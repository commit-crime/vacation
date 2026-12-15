# Product Requirements Specification (PRS)

**Project:** Golden Hour Goods Online Store
**Version:** 1.0 — replacement ecommerce scope
**Companion document:** `SRS.md`

---

## 1. Purpose

This document defines the product scope, user experience, business rules, boundaries, and acceptance criteria for the Golden Hour Goods online store.

It describes **what the product must do and why**. Technical implementation requirements are defined in `SRS.md`.

This document supersedes the former travel-booking product requirements. The travel booking product has been replaced rather than extended into a hybrid travel/store product.

---

## 2. Background

The customer now wants a general online store rather than a travel booking website. The store must sell physical products from a database-backed catalog, accept payment online, and give customers a way to review orders.

Customers must not be forced to create an account. A guest must be able to buy products, while a customer who wants ongoing visibility may sign up and log in. Store staff need a practical way to manage products and review fulfillment without editing code or redeploying for every catalog change.

---

## 3. Product vision

A visually polished, trustworthy ecommerce store where a visitor can:

- browse a focused catalog of physical products
- inspect clear product details, prices, imagery, and stock state
- add products to a cart
- check out as a guest or while signed in
- pay securely through Stripe-hosted checkout
- receive confirmation only after verified payment
- create an account and review order history
- trust that inventory, payment state, and order visibility are handled accurately

For the store owner, the product should provide a small but complete operational surface:

- manage the catalog in a database-backed admin area
- control inventory and product visibility
- inspect paid/unpaid/review/refunded orders
- mark paid orders fulfilled
- receive staff notifications when orders need attention

---

## 4. Business objectives

1. Sell physical products directly online without manual order entry.
2. Avoid overselling limited inventory under normal concurrent use.
3. Keep payment card data out of application infrastructure by using Stripe-hosted checkout.
4. Support low-friction guest purchases.
5. Provide optional accounts that create ongoing customer value without becoming a barrier to purchase.
6. Protect customer order history from exposure through unverified email claims.
7. Give store staff enough control to operate catalog and fulfillment workflows without a deployment.
8. Preserve a premium, cohesive visual experience rather than producing a generic storefront.

---

## 5. Success measures

| Measure | Target / expectation |
|---|---|
| Checkout completion | A guest can complete a valid purchase without staff involvement |
| Inventory correctness | Two simultaneous buyers cannot both purchase the final unit under normal concurrent use |
| Payment correctness | Orders are marked paid only after verified Stripe payment events |
| Abandoned checkout handling | Unpaid inventory allocations are released after checkout expiry |
| Idempotency | Retried client submissions do not create duplicate orders or double-decrement inventory |
| Account privacy | Guest orders are visible in an account only after the matching email is verified |
| Admin control | Store staff can edit catalog data and inspect orders without changing code |
| Accessibility | Keyboard and screen-reader users can browse, edit a cart, authenticate, and reach checkout |
| Visual quality | Store feels intentional, cohesive, and premium on mobile and desktop |
| Operational clarity | Payment exceptions create explicit review states and staff alerts |

---

## 6. Users and actors

### 6.1 Guest customer

A visitor who browses products, adds them to a browser-local cart, enters contact details, and pays without creating an account.

### 6.2 Authenticated customer

A visitor who creates an account or logs in. Authenticated customers can review orders attached to their account and, after email verification, eligible guest orders using the same email address.

### 6.3 Store administrator

A trusted user whose email appears in the configured admin email list. Administrators manage catalog products and review/fulfill orders. This MVP supports one operational admin role, not a complex permission matrix.

### 6.4 Stripe

Stripe hosts payment collection, produces signed webhook events, stores payment/refund details, and collects shipping address/phone information during checkout.

### 6.5 Store staff recipient

One or more operational email recipients who receive order and exception notifications. Staff recipients do not need application accounts merely to receive email.

---

## 7. Product scope

### 7.1 In scope

The MVP includes:

1. Public home, catalog, product-detail, FAQ, cart, checkout-result, signup, login, verification, account, and order-history pages.
2. Database-backed product catalog management.
3. Product active/featured flags, inventory counts, categories, copy, image references, prices, and compare-at prices.
4. Browser-local cart storage.
5. Server-side cart pricing and validation.
6. Guest checkout and signed-in checkout.
7. Stripe Checkout payment collection and shipping-address collection.
8. Flat-rate shipping configuration in cents.
9. Atomic temporary inventory allocation while payment is pending.
10. Expiration/release of unpaid checkout allocations.
11. Signed Stripe webhook processing and duplicate-event protection.
12. Payment states including pending, paid, expired, failed, review, and refunded.
13. Customer signup, login, logout, and opaque database-backed sessions.
14. Email verification tokens and verification flow.
15. Account order history and order detail pages.
16. Admin dashboard, product editor, order list/detail, and fulfillment state controls.
17. Customer order confirmation and staff order notification emails.
18. Payment review and operational alert emails.
19. Scheduled cleanup of expired checkout allocations and expired authentication/rate-limit records.
20. Retirement behavior for legacy travel pages and mutation endpoints.

### 7.2 Out of scope for this MVP

The following are intentionally excluded unless separately approved later:

- product deletion in the admin UI
- multiple product images, variants, sizes, colors, SKUs, or inventory bins
- coupons, discounts, promotions, gift cards, taxes, or complex shipping rules
- saved payment methods or card handling inside the application
- subscription products or payment plans
- customer password reset and email-change workflows
- multi-step account profile management
- customer self-service cancellation, returns, exchanges, or refund requests
- admin-initiated refunds inside the application UI
- shipment tracking, carrier integration, packing slips, or fulfillment provider integration
- multi-admin roles, audit dashboards, or staff invitation workflows
- CMS-managed marketing pages
- product reviews, recommendations, search, filtering, or pagination beyond the small catalog MVP
- international shipping configuration beyond the currently allowed countries
- marketplace/multi-vendor functionality
- continued travel booking functionality

---

## 8. Functional requirements

### 8.1 Public storefront

1. The home page must present the store brand, value proposition, featured products, account benefits, and clear catalog entry points.
2. The catalog page must list active products only.
3. Product cards must show at least image, name, category, summary, price, compare-at price when configured, and stock/sold-out state.
4. Product detail pages must be shareable by slug and must show complete product copy, price, inventory state, fulfillment/payment reassurance, quantity selection, and add-to-cart controls.
5. Inactive or unknown product slugs must not be publicly purchasable or visible as active products.
6. Featured products may be emphasized on the home page but must still be ordinary catalog products.

### 8.2 Cart

1. The cart is stored locally in the browser; it is not authoritative server state.
2. Customers may change quantities or remove items before checkout.
3. Quantities are bounded to the documented per-product maximum.
4. Before displaying totals or allowing checkout, the server must re-fetch products and calculate authoritative pricing.
5. The server must report unavailable products and insufficient inventory as cart validation issues.
6. Browser-submitted prices, totals, product names, or inventory values must never be trusted.
7. Cart contents should survive normal page navigation in the same browser.
8. After verified payment, the success flow should clear the browser cart.

### 8.3 Checkout

1. Checkout must support guests and signed-in customers.
2. Guests provide name, email, and optional phone before being sent to Stripe.
3. Signed-in customers use their account name/email as the authoritative customer identity; phone may still be provided or collected by Stripe.
4. Stripe Checkout must collect a shipping address using the configured allowed countries.
5. The application must calculate subtotal, shipping, and total server-side.
6. Starting checkout must create a pending order and reserve inventory atomically.
7. Client submissions must include a high-entropy idempotency key.
8. Replaying the same unchanged submission must return the existing open checkout rather than duplicate inventory/order effects.
9. Reusing the same idempotency key with different checkout content must be rejected.
10. If Stripe checkout creation fails, the pending order must be compensated and reserved inventory released.
11. Unpaid checkout sessions must expire and release inventory through webhook and/or scheduled cleanup.
12. Payment confirmation must depend on signed Stripe webhook processing, never merely on arrival at a success URL.

### 8.4 Payment and order states

Customer/admin visible payment states are:

| State | Meaning |
|---|---|
| `pending_payment` | Order created and inventory allocated; payment not confirmed |
| `paid` | Stripe payment verified and totals reconciled |
| `payment_expired` | Checkout expired before payment and inventory was released |
| `payment_failed` | Payment failed or checkout startup compensation occurred |
| `payment_review` | Money-related exception requires staff review before normal fulfillment |
| `refunded` | A full successful refund has been reconciled |

Fulfillment states are:

| State | Meaning |
|---|---|
| `unfulfilled` | Staff has not marked the order fulfilled |
| `fulfilled` | Staff has marked the order fulfilled |

Only paid orders may be marked fulfilled. Fulfillment state does not itself capture or refund money.

### 8.5 Payment review behavior

A paid Stripe event must enter payment review rather than normal paid fulfillment when:

- the Stripe amount or currency does not match the authoritative order total, or
- payment completes after the inventory allocation has already been released.

Payment review must produce a staff alert. Staff resolve the operational outcome manually.

### 8.6 Customer accounts

1. Signup requires name, email, and a password meeting documented strength rules.
2. Login requires email/password and must use generic failure messaging for invalid credentials.
3. Passwords must never be stored in plaintext or in reversible encryption.
4. Sessions must use opaque high-entropy tokens in HTTP-only cookies; browser JavaScript must not need session token access.
5. Logout must invalidate the current server-side session.
6. Accounts are optional and must not block guest checkout.
7. Admin authorization must be evaluated on the server for every protected page and route.
8. The configured admin email list plus completed email verification is the effective admin boundary; unverified signup must never be enough to claim an admin mailbox.

### 8.7 Email verification and guest-order visibility

1. A verification email is sent after signup and may be resent within rate limits.
2. Verification links use high-entropy one-time tokens with expiration.
3. Verification requires an explicit user action after opening the link so link scanners do not consume tokens.
4. Orders placed while signed in are attached directly to the account immediately.
5. Guest orders using the same email become visible only after that email is verified.
6. This restriction exists to prevent account creation from exposing another person’s order history merely because the creator knows their email address.

### 8.8 Customer order history

1. Authenticated customers can list visible orders.
2. Customers can open detail pages only for orders they own or are permitted to see through verified email matching.
3. Order details include order number, created/paid timestamps when available, items, quantities, unit/line totals, subtotal, shipping, total, payment state, fulfillment state, and shipping address when collected.
4. A customer must not be able to enumerate or open another customer’s order by guessing an ID.

### 8.9 Admin catalog management

1. Admins can create and edit products.
2. Product fields include name, slug, summary, description, category, image path/URL, image alt text, price, compare-at price, inventory count, active flag, and featured flag.
3. Slugs must be unique and URL-safe.
4. Product imagery must be local application media or HTTPS URLs.
5. Compare-at price, when present, must exceed sale price.
6. Products are hidden from the storefront by the active flag rather than deleted in this MVP.

### 8.10 Admin order management

1. Admins can review recent orders and open order details.
2. Order details include customer contact information, items, totals, shipping address, payment state, and fulfillment state.
3. Admins can mark paid orders fulfilled and can revert fulfillment to unfulfilled when operationally needed.
4. Admins must not alter payment status manually in this MVP; payment state is reconciled from Stripe events.
5. Refunds are operationally initiated in Stripe, not in the current admin UI.

### 8.11 Transactional email

The system sends:

1. customer order confirmation after verified payment
2. staff order notification after verified payment
3. staff alert for payment review or repeated webhook processing failures
4. email verification messages

Email delivery failure must not silently convert into duplicate customer/staff sends. Sent/claimed timestamps or equivalent guards are required.

---

## 9. Legacy travel-product retirement

1. Public travel catalog, booking, custom-trip, and cancellation URLs must not continue selling travel products.
2. Legacy travel mutation endpoints must not create payment sessions or reservations because the active Stripe webhook now serves store orders.
3. Legacy travel catalog routes may permanently redirect to `/shop`.
4. Legacy reservation tables may remain in the database for historical compatibility, but they are not part of the active product experience.

---

## 10. Experience quality requirements

1. The store must be responsive across mobile and desktop widths.
2. Primary actions must have visible labels, focus states, and keyboard reachability.
3. Images must have meaningful alternative text supplied through catalog data.
4. Loading, empty, error, sold-out, payment-pending, and confirmation states must be understandable.
5. The visual language should remain cohesive with the existing editorial design system: strong typography, warm colors, generous whitespace, and tactile borders/shadows.
6. Motion should enhance the experience without blocking checkout or hiding essential content.
7. No checkout-critical copy may blame users for inventory/payment races; errors should explain what changed and what to do next.

---

## 11. Privacy, security, and trust requirements

1. Card details must never touch the application.
2. Stripe webhooks must be signature-verified.
3. Session cookies must be HTTP-only, SameSite=Lax, and secure in production.
4. Verification/session tokens must be high-entropy and stored only as hashes.
5. Authentication, cart checkout, verification, and sensitive mutation endpoints must be rate-limited where practical.
6. Admin routes must independently verify authentication and authorization even though they are not linked publicly.
7. Browser code must never receive Stripe secret keys, database credentials, password hashes, session token hashes, or unrelated customer data.
8. Security headers must reduce exposure to framing, content sniffing, and unauthorized resource loading.

---

## 12. Acceptance criteria

The replacement store is accepted when the following are true:

### Storefront

- [ ] A visitor can open the home page, catalog, and a product detail page.
- [ ] Active products render with correct server-provided price/inventory data.
- [ ] Inactive or unknown products are not publicly purchasable.

### Cart/checkout

- [ ] A visitor can add a product, review cart contents, and reach Stripe Checkout.
- [ ] Server-side cart validation catches unavailable or insufficient inventory.
- [ ] Simultaneous purchase attempts cannot consume the final unit twice.
- [ ] Repeating the same idempotent submission does not create duplicate orders or decrement inventory twice.
- [ ] Stripe startup failure releases reserved inventory.
- [ ] Expired unpaid checkout releases inventory.

### Payment/webhooks

- [ ] A signed successful payment webhook marks the order paid and stores payment/shipping snapshots.
- [ ] Duplicate webhook deliveries do not duplicate confirmation emails or payment effects.
- [ ] Amount/currency mismatch produces `payment_review`, not normal fulfillment.
- [ ] Full refund events reconcile the order to refunded state.

### Accounts/orders

- [ ] A customer can sign up, log in, log out, and log in again.
- [ ] Password hashes are versioned salted scrypt hashes, not plaintext.
- [ ] Signed-in orders appear in account history immediately.
- [ ] Guest orders are hidden before email verification and visible after verification.
- [ ] One customer cannot open another customer’s order detail page.

### Admin

- [ ] Non-admin users cannot access admin pages or admin APIs.
- [ ] An admin can create/edit products and changes appear in the catalog.
- [ ] An admin can inspect order details.
- [ ] An admin cannot mark an unpaid order fulfilled.
- [ ] An admin can mark a paid order fulfilled.

### Quality gates

- [ ] `bun run lint` passes.
- [ ] `bun run typecheck` passes.
- [ ] Unit and integration tests pass.
- [ ] Production build passes.
- [ ] Playwright smoke/critical flows pass in an appropriate test environment.
