# Software Requirements Specification (SRS)

**Project:** Golden Hour Goods Online Store
**Version:** 1.0 — replacement ecommerce implementation
**Companion document:** `PRS.md`

---

## 1. Introduction

### 1.1 Purpose

This document specifies the software architecture, data model, interfaces, functional behavior, concurrency controls, security requirements, error handling, testing requirements, and deployment constraints for the Golden Hour Goods online store defined in `PRS.md`.

The product requirements define **what** the product must do. This specification defines required **system behavior and technical design constraints**.

### 1.2 Scope

The system consists of:

1. A unified Next.js application providing server-rendered pages, hydrated client components, and route handlers.
2. A PostgreSQL database accessed through Drizzle ORM.
3. Stripe Checkout, signed webhook, and refund reconciliation integrations.
4. Resend transactional email delivery.
5. Database-backed customer authentication and sessions.
6. Scheduled cleanup of expired payment inventory allocations and expired security/rate-limit records.

The active system does not include travel booking, a CMS, customer self-service refunds, shipment carrier integration, or admin-initiated refunds.

### 1.3 Definitions

| Term | Definition |
|---|---|
| Route handler | A Next.js serverless HTTP endpoint in `app/api/**/route.ts`. |
| Server component | A React component rendered only on the server. |
| Client component | A React component marked `'use client'` that hydrates in the browser. |
| Server-only module | A module importing `server-only` that must never be bundled for browser code. |
| Product | A database-managed purchasable physical good. |
| Cart | Browser-local product/quantity state that is never authoritative. |
| Order | Database record of a checkout attempt and resulting payment/fulfillment state. |
| Order item | Immutable purchased-product snapshot associated with an order. |
| Inventory allocation | Temporary decrement of product inventory while payment is pending. |
| Idempotency key | Client-generated UUID used to make checkout submission retry-safe. |
| Safe user | Server-derived customer DTO containing no password/session secrets. |
| Session | Opaque high-entropy authentication token stored only as a hash in PostgreSQL. |
| Payment review | Explicit state used when Stripe money/payment facts do not safely reconcile. |
| Stripe Checkout Session | Stripe-hosted payment flow created by the server. |
| Webhook | Stripe-signed server-to-server event notification. |

---

## 2. Overall architecture

### 2.1 High-level design

```text
┌──────────────────────────────────────────────────────────────┐
│ Browser                                                       │
│ Server-rendered storefront + hydrated cart/auth/admin forms   │
│ Browser-local cart storage                                    │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTPS
                ▼
┌──────────────────────────────────────────────────────────────┐
│ Next.js application                                           │
│ App Router pages and route handlers                           │
│ Server-only catalog/cart/order/auth/payment/email services    │
└───────┬───────────────────┬───────────────────┬──────────────┘
        │                   │                   │
        ▼                   ▼                   ▼
┌───────────────┐   ┌───────────────┐   ┌──────────────────────┐
│ PostgreSQL    │   │ Stripe        │   │ Resend               │
│ products      │   │ Checkout      │   │ verification/order/  │
│ orders/items  │   │ webhooks      │   │ staff email          │
│ users/sessions│   │ refunds       │   │                      │
└───────────────┘   └───────────────┘   └──────────────────────┘
```

### 2.2 Systems of record

- PostgreSQL is authoritative for products, inventory counts, orders, order visibility, sessions, verification tokens, audit events, and rate-limit windows.
- Stripe is authoritative for card payment, payment intent, charge, and refund execution details.
- Browser localStorage is only a convenience cart cache and is never authoritative.
- Static configuration is authoritative only for store-wide shipping amount, support/brand details, admin email configuration, and application URL.

### 2.3 Server/client boundary

Modules that touch secrets, databases, Stripe, email, password hashes, or raw tokens must import `server-only` or otherwise remain server-only. Client components receive narrow DTOs only.

Browser code must never receive:

- Stripe secret keys or webhook secrets
- database credentials
- password hashes
- session token hashes
- raw verification/session tokens except the token intentionally delivered in a verification URL
- unrelated customer/order data
- server-only environment variables

---

## 3. Technology requirements

| Area | Required implementation |
|---|---|
| Framework | Next.js App Router, React Server Components, strict TypeScript |
| Database | PostgreSQL |
| ORM/migrations | Drizzle ORM and Drizzle-generated SQL migrations |
| Payment | Stripe Checkout and signed Stripe webhooks |
| Email | Resend transactional email |
| Password hashing | Node crypto scrypt with per-password random salt |
| Validation | Zod schemas at API boundaries |
| Styling | Tailwind CSS and project UI primitives |
| Unit/integration tests | Vitest |
| Browser tests | Playwright |

---

## 4. Data model

### 4.1 `users`

Represents customer/admin accounts.

Important columns:

- `id uuid primary key`
- `name text not null`
- `email text not null unique`
- `password_hash text not null`
- `role user_role not null default 'customer'`
- `phone text`
- `shipping_address jsonb`
- `email_verified_at timestamptz`
- `last_login_at timestamptz`
- `created_at`, `updated_at`

Rules:

1. Emails are normalized lowercase before storage/authentication.
2. The configured `ADMIN_EMAILS` environment list plus completed email verification is the effective authorization boundary even though a role column exists for operational visibility.
3. Password hashes are never returned in DTOs.
4. Profile edits may update display name, phone, and default US shipping address; email changes remain unsupported because email verification anchors order visibility.
5. Account deletion is password-confirmed and removes the user row, sessions, and verification tokens. Order rows are preserved for operations with `orders.user_id` set null by database rule.

### 4.2 `auth_sessions`

Represents opaque login sessions.

Important columns:

- `id uuid primary key`
- `user_id uuid references users on delete cascade`
- `token_hash text not null unique`
- `expires_at timestamptz not null`
- `created_at`, `last_used_at`

Rules:

1. Raw session tokens are generated with at least 256 bits of randomness.
2. Only SHA-256 hashes are stored.
3. Cookies are HTTP-only, SameSite=Lax, path `/`, and secure in production.
4. Logout deletes the matching session row.
5. Expired sessions are rejected and periodically deleted.

### 4.3 `email_verification_tokens`

Represents one-time email verification links.

Important columns:

- `id uuid primary key`
- `user_id uuid references users on delete cascade`
- `token_hash text not null unique`
- `expires_at timestamptz not null`
- `consumed_at timestamptz`
- `created_at`

Rules:

1. Raw tokens are high-entropy and stored only as hashes.
2. Tokens expire after 24 hours.
3. Tokens are consumed atomically and may be used once.
4. Issuing a new token supersedes outstanding unconsumed tokens for that user.
5. Successful consumption marks outstanding tokens for that user consumed.
6. Verification is performed through POST after an explicit click, not automatically by a GET page load.

### 4.4 `products`

Represents admin-managed catalog products.

Important columns:

- `id uuid primary key`
- `slug text not null unique`
- `name`, `summary`, `description`, `category`
- `image_path`, `image_alt`
- `price_cents integer not null`
- `compare_at_price_cents integer`
- `inventory_count integer not null default 0`
- `active boolean not null default true`
- `featured boolean not null default false`
- `created_at`, `updated_at`

Constraints/indexes:

- unique slug
- active/featured and category indexes
- nonnegative price, compare-at price, and inventory checks

Rules:

1. Public storefront queries filter `active = true`.
2. Inventory may never become negative.
3. Product deletion is intentionally absent in the MVP; inactive preserves order history.
4. Product price/inventory must be checked transactionally when checkout starts.

### 4.5 `orders`

Represents a store checkout/order lifecycle.

Important columns:

- `id uuid primary key`
- `order_number text not null unique`
- `user_id uuid references users on delete set null`
- `customer_name`, `customer_email`, `customer_phone`
- `payment_status store_payment_status`
- `fulfillment_status store_fulfillment_status`
- `subtotal_cents`, `shipping_cents`, `total_cents`, `amount_refunded_cents`
- `currency`
- Stripe session/payment intent/charge/refund identifiers
- `shipping_address jsonb`
- `checkout_payload_hash`
- `idempotency_key text not null unique`
- `checkout_expires_at`
- `inventory_released_at`
- `created_at`, `updated_at`, `paid_at`
- customer/staff confirmation timestamp guards

Required indexes/constraints:

- unique order number
- unique idempotency key
- unique Stripe Checkout Session ID
- user/customer email/payment status/created-at indexes
- nonnegative money checks

### 4.6 `order_items`

Represents immutable purchased product snapshots.

Important columns:

- `id uuid primary key`
- `order_id uuid references orders on delete cascade`
- `product_id uuid references products on delete set null`
- `product_name`, `product_slug`, `image_path`
- `unit_price_cents`, `quantity`, `line_total_cents`

Rules:

1. Snapshots preserve customer-facing purchase facts even if catalog copy changes later.
2. Quantity must be positive.
3. Money amounts must be nonnegative.

### 4.7 `processed_stripe_events`

Provides webhook duplicate protection.

Important columns:

- `stripe_event_id text primary key`
- `event_type`
- legacy `reservation_id`
- `order_id`
- `processed_at`

Rules:

1. Event IDs are claimed before processing.
2. Duplicate deliveries return duplicate success without repeating side effects.
3. If processing fails, the claim row is removed so Stripe retry can be processed.

### 4.8 `audit_events`

Operational/security audit trail.

Important columns:

- `id uuid primary key`
- optional legacy `reservation_id`
- optional `order_id`
- optional `user_id`
- `event_type`
- `metadata jsonb`
- `created_at`

Audit rows must not contain secrets, raw tokens, password data, or card data.

### 4.9 `rate_limit_windows`

Fixed-window rate-limit counters.

Important columns:

- `key text primary key`
- `count integer`
- `expires_at`
- timestamps

Rate-limit identities are hashed before inclusion in keys. Expired rows are periodically deleted.

### 4.10 Legacy tables

The legacy `reservations` table remains for historical-data compatibility. It is outside the active store domain. Active store code must not create new travel reservations, and retired travel mutation endpoints return `410 Gone`.

---

## 5. Authentication and authorization behavior

### 5.1 Password hashing

Passwords use versioned scrypt hashes with format:

```text
scrypt:v1:N:r:p:salt:derived-key
```

Current parameters are `N=16384`, `r=8`, `p=1`, 16-byte random salts, and 64-byte derived keys. Verification uses constant-time comparison after length validation. Unsupported or malformed formats fail closed.

### 5.2 Signup

`POST /api/auth/signup`

1. Validates name/email/password with Zod.
2. Normalizes email lowercase.
3. Applies IP and email rate limits.
4. Creates the user or returns conflict for an existing email.
5. Creates the account as a customer because email ownership is not yet verified.
6. Sends a verification email when possible; email failure does not prevent account creation.
7. Creates an authenticated session and sets the session cookie.
8. Returns only the safe user DTO.

### 5.3 Login

`POST /api/auth/login`

1. Validates email/password.
2. Applies IP and email rate limits.
3. Verifies password against the stored hash.
4. Performs a verification attempt even for missing users using a dummy hash to reduce obvious timing disparity.
5. Returns the same generic invalid-credentials error for wrong password or missing account.
6. Updates last login and synchronizes the stored role with the authoritative configured-and-verified admin boundary.
7. Creates a new session and safe user response.

### 5.4 Current session

`GET /api/auth/session` returns `{ user: SafeUser | null }` with no-store caching behavior.

### 5.5 Logout

`POST /api/auth/logout` deletes the server-side session matching the current cookie and clears the cookie.

### 5.6 Profile update

`PATCH /api/auth/profile`

1. Requires an authenticated session.
2. Validates display name, optional phone, and optional default shipping address with Zod.
3. Treats omitted phone/address fields as unchanged and explicit nulls as clearing those fields.
4. Rejects incomplete shipping addresses rather than storing unusable partial defaults.
5. Returns only the safe user DTO and records a non-sensitive audit event.

### 5.7 Account deletion

`DELETE /api/auth/account`

1. Requires an authenticated session and the current account password.
2. Applies user/IP rate limits to password confirmation attempts.
3. Deletes sessions and verification tokens, deletes the user row in one transaction, and relies on `orders.user_id ... on delete set null` to detach historical orders.
4. Preserves completed order rows required for payment, tax, fulfillment, and audit operations; deletion UI must disclose that retention.
5. Clears the current HTTP-only session cookie.

### 5.8 Email verification

`POST /api/auth/verify-email`

1. Accepts a token in JSON.
2. Applies IP rate limiting.
3. Consumes only unexpired, unconsumed token hashes.
4. Sets `email_verified_at` on the user.
5. Invalidates outstanding tokens for that user.

`POST /api/auth/resend-verification` requires an authenticated user and is rate limited. It creates a superseding token and sends email.

### 5.9 Admin authorization

Admin pages use server-side redirects for unauthenticated/non-admin users. Admin APIs independently call server authorization logic and return:

- `401 authentication_required` when logged out
- `403 admin_required` when authenticated but not admin

An account is effectively admin only when its normalized email is present in `ADMIN_EMAILS` and its email has been verified. This boundary is evaluated when safe user DTOs are produced, so removing an email from configuration revokes effective admin access even for an existing session. Unverified signup alone must never grant admin access.

---

## 6. Storefront behavior

### 6.1 Routes

| Route | Behavior |
|---|---|
| `/` | Dynamic home page with featured products |
| `/shop` | Dynamic active-product catalog |
| `/shop/[slug]` | Dynamic active-product detail or 404 |
| `/cart` | Browser cart review and checkout start |
| `/checkout/success` | Payment confirmation polling by Checkout Session ID |
| `/checkout/cancelled` | Unpaid/cancelled checkout explanation |
| `/faq` | Static store policy/FAQ content |
| `/login`, `/signup` | Authentication forms |
| `/verify-email` | Explicit token consumption UI |
| `/account` | Profile/email verification/account navigation |
| `/account/orders` | Customer-visible order list |
| `/account/orders/[orderId]` | Customer-visible order detail |
| `/admin` | Admin dashboard |
| `/admin/products` | Product administration |
| `/admin/products/new` | Product creation |
| `/admin/products/[productId]` | Product editing |
| `/admin/orders` | Order administration |
| `/admin/orders/[orderId]` | Order detail/fulfillment control |

Legacy `/packages`, `/rentals`, and `/custom-trip` pages permanently redirect to `/shop`. Legacy booking/cancellation pages redirect away from retired booking flows.

### 6.2 Product rendering

1. Product data is fetched in server components or route handlers.
2. Public product detail uses slug lookup and active filtering.
3. Product structured data uses server price and stock state.
4. Product images use `next/image` for local images and configured HTTPS remote images.

### 6.3 Cart storage and quoting

Browser cart entries are stored under a versioned localStorage key as product ID/quantity pairs. Corrupt entries are ignored. Same-tab cart updates dispatch a local event so navigation count and cart page state update.

`POST /api/store/cart`

Request:

```json
{
  "items": [{ "productId": "uuid", "quantity": 2 }]
}
```

Behavior:

1. Validates shape, UUIDs, array bounds, and quantity bounds.
2. Aggregates duplicate product IDs.
3. Re-fetches products from PostgreSQL.
4. Calculates line totals, subtotal, shipping, total, and validation issues.
5. Returns no-store JSON.

Client-rendered totals must come from this endpoint, not local product snapshots.

### 6.4 Checkout API

`POST /api/store/checkout`

Request shape:

```json
{
  "items": [{ "productId": "uuid", "quantity": 1 }],
  "customer": { "name": "Ada", "email": "ada@example.com", "phone": "+1 555 0100" },
  "shippingAddress": {
    "name": "Ada",
    "line1": "100 Test Street",
    "city": "Austin",
    "state": "TX",
    "postalCode": "78701",
    "country": "US"
  },
  "idempotencyKey": "uuid"
}
```

Behavior:

1. Validates request and applies IP/email rate limits.
2. Loads current session. For authenticated customers, account name/email override browser-supplied customer identity. Saved account shipping details are used by the browser as editable prefill values, while the submitted shipping address is always validated server-side.
3. Re-quotes cart server-side and rejects unavailable/insufficient items. Carts above the configured maximum supported subtotal are rejected before order insertion so integer totals and Stripe limits cannot overflow.
4. Canonicalizes customer identity, validated shipping address, and submitted item quantities into a SHA-256 checkout payload hash. Server-derived totals are intentionally excluded so a retry of the exact same client payload remains a retry even if catalog pricing changes while the original session is open.
5. Checks idempotency key before creating a new order.
6. Creates pending order, decrements inventory, inserts item snapshots, and records audit event in one transaction.
7. Creates a Stripe Checkout Session.
8. Stores the Checkout Session ID on the order.
9. Returns hosted checkout URL, order ID, order number, and expiry.

### 6.5 Inventory allocation transaction

Inside the database transaction:

1. Insert pending order with `idempotency_key` conflict protection.
2. For each line in deterministic product order, execute conditional inventory update:
   - matching product ID
   - product still active
   - price still equals quoted price
   - `inventory_count >= quantity`
3. If any update does not affect a row, throw a conflict and roll back the transaction.
4. Insert immutable order item snapshots.
5. Insert audit event.

This prevents negative inventory and protects against concurrent final-unit purchases. A competitor may fail either during pre-quote validation or transactional allocation depending on timing; both are acceptable safe outcomes.

### 6.6 Checkout idempotency

1. Replaying a byte-equivalent canonical payload with the same idempotency key returns the existing open Stripe session.
2. If the order is already paid, the response directs to application success state instead of creating another order.
3. If the original session is closed/expired, the client is told to start again.
4. Reusing the key with a different payload hash returns `409 idempotency_conflict`.
5. Database uniqueness protects against exact races even when two requests check before either inserts.
6. The browser persists only a hashed checkout fingerprint with the idempotency key locally for a short bounded window so leaving for Stripe and returning after cancellation retries the same open session instead of stacking duplicate inventory allocations. Terminal startup/expiry failures clear that client-side attempt; successful payment confirmation clears it with the cart.

### 6.7 Stripe startup compensation

If Stripe session creation fails or no hosted URL is returned:

1. Inventory allocation is released.
2. Payment state becomes `payment_failed`.
3. Compensation is audited.
4. The user receives a safe payment-startup error rather than a partial success.

If Stripe returns a usable hosted session but the local write that stores its session ID fails, the inventory allocation is intentionally retained. The session metadata still identifies the order for webhook recovery, payment confirmation backfills the missing session ID, and ordinary expiry cleanup handles abandonment. Releasing that allocation immediately could otherwise create a paid-after-release review for a session the customer may already possess.

### 6.8 Checkout expiry cleanup

`POST` or `GET /api/jobs/expire-holds` requires `Authorization: Bearer $CRON_SECRET`. The legacy path name is retained for scheduler compatibility.

Behavior:

1. Finds up to 100 pending orders whose `checkout_expires_at` is at least 15 minutes in the past and whose inventory has not been released. The grace period avoids racing Stripe’s own expiry/payment settlement boundary; the Stripe expiry webhook remains the primary prompt release path.
2. Atomically transitions eligible orders to `payment_expired` and increments product inventory by order-item quantities.
3. Retries missing customer/staff order-confirmation emails for orders paid in the last 24 hours, capped per run. Claim timestamps still prevent duplicate sends when webhook delivery originally succeeded.
4. Deletes expired rate-limit windows, auth sessions, and email verification tokens.
5. Returns counts.

The operation is idempotent because only rows still pending/unreleased are claimed.

---

## 7. Stripe integration

### 7.1 Checkout Session creation

Store Checkout Sessions are created with:

- `mode: payment`
- card payment method only
- server-calculated line items
- customer email
- metadata containing `storeOrderId`, `orderNumber`, and `checkoutKind`
- success URL `/checkout/success?session_id={CHECKOUT_SESSION_ID}`
- cancel URL `/checkout/cancelled` without exposing an order identifier unnecessarily
- expiration aligned with application inventory allocation
- payment-intent metadata
- payment-intent shipping details matching the validated storefront shipping address
- phone collection enabled
- flat-rate standard shipping option using server-configured cents

Stripe amount/currency are not trusted blindly during confirmation; they are reconciled against the order.

### 7.2 Order status endpoint

`GET /api/order-status?sessionId=<id>`

Returns a narrow status DTO:

```json
{
  "orderNumber": "GH-...",
  "paymentStatus": "pending_payment",
  "fulfillmentStatus": "unfulfilled",
  "totalCents": 6599,
  "currency": "usd"
}
```

The Checkout Session ID acts as a high-entropy bearer reference for this narrow status response. It does not expose items, addresses, customer identity, or payment credentials. The success page polls this endpoint while payment is pending.

### 7.3 Webhook endpoint

`POST /api/stripe/webhook`

1. Reads raw request body.
2. Requires `STRIPE_WEBHOOK_SECRET` and `stripe-signature`.
3. Constructs/verifies the Stripe event before any business processing.
4. Claims the event ID in `processed_stripe_events`.
5. Dispatches supported event types.
6. Returns duplicate success for already processed events.
7. Deletes the event claim if processing throws so Stripe retry can be handled.
8. Records repeated processing failures and sends staff alerts.

Invalid signatures return 400. Missing webhook configuration returns 500 without processing.

### 7.4 Supported events

| Event | Required behavior |
|---|---|
| `checkout.session.completed` | Retrieve expanded session, verify payment state/totals, mark paid or payment review |
| `checkout.session.async_payment_succeeded` | Same as completed |
| `checkout.session.expired` | Release pending inventory and mark expired |
| `checkout.session.async_payment_failed` | Release pending inventory and mark failed |
| `refund.created` | Reconcile refund amount/state where possible |
| `refund.updated` | Reconcile refund amount/state |
| `refund.failed` | Reconcile/alert staff for failed refund |
| `charge.refund.updated` | Reconcile refund object updates for selected payment methods |
| `charge.refunded` | Reconcile charge-level refunded amount and full-refund state |

Unsupported events are acknowledged after duplicate-safe recording without business effects.

### 7.5 Paid confirmation transaction

For a completed paid checkout session:

1. Find the order by session ID or `storeOrderId` metadata.
2. Return without duplicate side effects if already paid.
3. Verify Stripe payment status is paid/no-payment-required.
4. Compare `amount_total` and currency to order totals.
5. Detect payment after inventory release.
6. Lock the order row, re-check release/refund state under that lock, and atomically update payment state, payment intent/charge IDs, phone, refund total, and paid timestamp only from eligible states. Shipping captured at checkout is preserved unless a newer Stripe-collected shipping snapshot exists. Late payment after inventory release must remain payment review even when expiry and completion webhooks race.
7. Record audit event in the same transaction.
8. Send customer/staff confirmation emails only for normal paid state.
9. Send payment-review alert for exception state.

### 7.6 Payment review transitions

If amount/currency mismatch or late payment after inventory release exists, the order enters `payment_review`. It is not silently fulfilled. Staff must inspect Stripe, inventory, and customer impact manually.

### 7.7 Refund reconciliation

Refund events locate orders by refund ID, payment intent, charge, or store-order metadata on the Stripe payment intent. The metadata fallback matters because Stripe does not guarantee webhook ordering. Successful refund amounts are aggregated from Stripe where possible. When successful refunds equal or exceed the order total, payment state becomes `refunded`. Partial refunds update amount without changing normal paid status. If refund reconciliation arrives before checkout completion, later completion processing preserves the refunded state while backfilling payment identifiers and shipping details. Failed/canceled refund events alert staff when manual attention is needed.

---

## 8. Order visibility and administration

### 8.1 Customer visibility rule

A customer can see an order when either:

1. `orders.user_id = user.id`, or
2. the user's email is verified and `orders.customer_email = user.email`.

The email condition must not be included for unverified users.

### 8.2 Customer order queries

- List queries order by creation descending and limit recent results.
- Detail queries include the same ownership predicate in the database query.
- Missing or unauthorized orders produce the same not-found page behavior.

### 8.3 Admin order update API

`PATCH /api/admin/orders/[orderId]`

1. Requires admin.
2. Validates UUID and body.
3. Accepts only `fulfillmentStatus` of `unfulfilled` or `fulfilled`.
4. Rejects marking unpaid orders fulfilled with `409 order_not_paid`.
5. Returns updated order DTO.

### 8.4 Admin product APIs

`POST /api/admin/products` creates a product.
`PATCH /api/admin/products/[productId]` replaces editable product fields.

Both require admin and validate with a strict Zod schema. Slug uniqueness is checked with a friendly conflict error. Database uniqueness remains the final race protection.

---

## 9. Email behavior

### 9.1 Delivery configuration

Resend is initialized only server-side. In non-production, missing `RESEND_API_KEY` simulates delivery and logs a warning. In production, missing configuration is an error.

`EMAIL_FROM` must be a verified sender. Staff recipients are configured with `STAFF_NOTIFICATION_EMAILS`.

### 9.2 Order confirmation workflow

After normal payment confirmation:

1. Customer and staff notifications are claimed independently using timestamp columns.
2. A claim succeeds only when the timestamp is currently null.
3. If sending fails, the timestamp is cleared so retry is possible.
4. Delivery failures are audited.
5. Customer confirmation failure creates a staff alert.

This design prevents simple duplicate sends while preserving retry ability. Scheduled cleanup retries missing confirmations for orders paid within the last 24 hours.

### 9.3 Verification email

Contains a `/verify-email?token=...` link. The raw token exists only in the email/link; the database stores a hash. The destination page requires explicit verification action.

### 9.4 Sensitive-content rules

Emails must not include password data, session tokens, card details, Stripe secrets, or raw verification tokens beyond the intended verification URL itself.

---

## 10. Security requirements

### 10.1 HTTP security headers

The application sets headers including:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- restrictive `Permissions-Policy`
- `X-Frame-Options: DENY`
- Content Security Policy with self/default restrictions, no third-party script/connect allowances in the current application UI, no object embeds, and no framing

Development may relax script evaluation only as required by the framework.

### 10.2 Input validation

All API JSON/query input must use strict Zod schemas. JSON bodies are read with a bounded size limit before parsing. Browser validation is progressive enhancement only. Server validation is authoritative.

### 10.3 Rate limiting

At minimum, the following are rate limited:

- signup by IP/email
- login by IP/email
- checkout by IP/customer email
- verification attempts by IP
- verification resend by user/IP

Counters use fixed windows in PostgreSQL and hashed identities. Client-IP identity trusts platform forwarding headers only on Vercel, or outside Vercel only when `TRUST_PROXY_HEADERS=true` documents an operator-controlled proxy that writes those headers correctly; otherwise forwarding headers are ignored as forgeable and the fallback identity is `unknown`.

### 10.4 CSRF and cookie posture

Session cookies are SameSite=Lax. Mutation APIs use JSON request bodies and do not accept cross-origin form posts as valid JSON. Any future cookie-authenticated form POST or non-JSON mutation must reevaluate CSRF protection explicitly.

### 10.5 Error exposure

API responses must not leak stack traces, SQL errors, secret values, or whether internal database constraints failed unexpectedly. Unexpected errors are logged server-side with limited metadata and return a generic response.

### 10.6 Secrets rules

- No server secret may use `NEXT_PUBLIC_`.
- Secrets must not be committed.
- Audit logs must not contain raw tokens or payment secrets.
- Test credentials must be test-mode/disposable only.

---

## 11. Retired travel API behavior

The following legacy endpoints return HTTP `410` with code `travel_storefront_retired` and must not perform reservation/payment mutations:

- `/api/availability`
- `/api/booking-status`
- `/api/checkout`
- `/api/inquiry`
- `/api/offerings`
- `/api/cancellation/validate`
- `/api/cancellation/confirm`

This explicit retirement prevents old clients from creating travel Stripe sessions that the active store webhook would not fulfill.

---

## 12. Error and edge-case handling

### 12.1 Product/cart edge cases

- Unknown product ID → cart issue `unavailable`
- Inactive product → cart issue `unavailable`
- Quantity over configured maximum → `insufficient_inventory`
- Quantity over current stock → `insufficient_inventory`
- Empty/invalid cart → validation or empty-cart conflict
- Product deletion is unavailable, so historical snapshots remain coherent

### 12.2 Checkout edge cases

- Stripe startup failure → compensate inventory and return safe 502
- Concurrent final inventory → one success, one safe conflict
- Same idempotency key/payload → replay original session
- Same idempotency key/different payload → conflict
- Original session closed → instruct client to start again
- Payment after inventory release → payment review
- Amount/currency mismatch → payment review

### 12.3 Auth edge cases

- Duplicate signup email → conflict
- Wrong password/missing user → same generic invalid-credentials response
- Malformed stored password hash → verification false
- Expired/used verification token → invalid-token error
- Logout without valid session → successful idempotent cookie clearing

---

## 13. Performance requirements

1. Catalog queries use active/featured/category indexes appropriate for small-to-medium catalogs.
2. Order visibility queries index user ID and customer email.
3. Order list item loading uses batched `inArray` queries rather than per-order item queries.
4. Client cart quote requests are made only when browser cart contents change.
5. Product pages render primary image with appropriate priority only for above-the-fold use.
6. The small-catalog MVP does not implement pagination/search; adding either requires revisiting indexes and query limits.

---

## 14. Accessibility requirements

1. Pages must provide a skip-to-content link and a single logical main landmark.
2. Controls must use native labels, buttons, links, selects, inputs, and details where possible.
3. Focus must be visible.
4. Product images require meaningful alt text; decorative item thumbnails may use empty alt when adjacent text identifies the product.
5. Payment/loading status must be understandable through text, not color alone.
6. Forms must expose errors as text adjacent to the action.
7. Keyboard users must be able to reach product links, quantity controls, cart controls, auth forms, and checkout actions.

---

## 15. Testing requirements

### 15.1 Unit tests

Cover at minimum:

- password hash format/verification/fresh salts/malformed hashes
- authentication schema strength and strictness
- admin product validation
- checkout/cart schema validation
- redirect sanitization
- shipping configuration validation
- money formatting

### 15.2 Integration tests

Integration tests use real PostgreSQL, either embedded isolated PostgreSQL or a disposable external test database. Cover at minimum:

- migration applicability
- product CRUD/slug uniqueness/active filtering
- cart aggregation, server pricing, and inventory issues
- checkout inventory decrement and item snapshots
- concurrent final-unit behavior
- idempotency replay/conflict
- Stripe startup compensation
- checkout expiry and release-once behavior
- signup/login/session invalidation
- verification token hashing/single use
- verified guest-order visibility rule
- admin fulfillment constraints
- paid webhook confirmation and duplicate handling
- payment review on mismatch
- expiry webhook inventory release
- refund reconciliation

### 15.3 Playwright tests

Public smoke tests cover navigation, catalog/product rendering, cart interactions, authentication forms, admin protection, FAQ, and browser console errors.

Critical tests cover verified guest-order visibility, cross-customer order access denial, and optional production-like Stripe test checkout when explicit credentials/webhook forwarding are present.

### 15.4 Required verification commands

```sh
bun run lint
bun run typecheck
bun run test
bun run build
```

E2E execution is environment-dependent and documented in `README.md`.

---

## 16. Deployment requirements

### 16.1 Required production configuration

- canonical HTTPS `APP_URL`
- production PostgreSQL `DATABASE_URL`
- Stripe live secret key
- Stripe webhook signing secret for the production endpoint
- verified Resend sender/API key
- staff notification recipients
- admin email list
- high-entropy cron secret
- shipping amount in cents

### 16.2 Migration deployment

1. Generate migrations with `bun run db:generate` after schema changes.
2. Review generated SQL.
3. Apply with `bun run db:migrate` against the intended database.
4. Do not run destructive migration rewrites casually once production data exists.

### 16.3 Scheduler deployment

`vercel.json` schedules `/api/jobs/expire-holds` every ten minutes. The host must inject/retain `CRON_SECRET`, and the scheduler authorization header must match the endpoint contract.

### 16.4 Webhook deployment

The production Stripe webhook endpoint must be exactly:

```text
$APP_URL/api/stripe/webhook
```

Required events are those listed in section 7.4. Webhook secret rotation requires updating the application environment before or during endpoint reconfiguration to avoid rejected events.

---

## 17. Operational limitations and future work

Known intentional MVP limitations:

1. No product deletion UI.
2. No admin refund initiation UI.
3. No password reset/email change.
4. No shipment tracking or carrier integration.
5. No tax/coupon/variant system.
6. No customer self-service cancellation/return flow.
7. Legacy travel implementation files/tables may remain inert for historical compatibility, but active routes are retired.

Future work must preserve the server authority, inventory atomicity, webhook verification, customer privacy, and payment-review semantics defined here unless a deliberate migration plan supersedes them.
