# Golden Hour Goods online store

A unified Next.js App Router ecommerce application with a database-managed product catalog, browser cart, guest checkout, optional customer accounts, order history, Stripe-hosted payment, webhook-driven fulfillment state, transactional email, and an authenticated admin area.

## Stack

- Next.js 16 + React 19 + strict TypeScript
- Tailwind CSS, Radix primitives, selective Framer Motion
- PostgreSQL + Drizzle ORM migrations
- Stripe Checkout, signed webhooks, and refund reconciliation
- Resend transactional email
- Database-backed opaque authentication sessions
- Vitest unit/integration tests and Playwright end-to-end tests

## Implemented store capabilities

- Public home, catalog, product-detail, FAQ, cart, checkout-result, and account pages
- Database-backed products with slug, category, copy, imagery, price, compare-at price, inventory, active flag, and featured flag
- Browser-local cart; price, product availability, and inventory are always revalidated server-side
- Guest checkout and signed-in checkout through Stripe-hosted payment pages, with validated shipping details collected before handoff
- Atomic inventory allocation while checkout is pending, with expiry/release for unpaid sessions
- Signed Stripe webhook processing with duplicate-event protection, amount/currency validation, payment review state, shipping-address capture, expiry handling, and refund reconciliation
- Optional signup/login using scrypt password hashes and opaque HTTP-only session cookies
- Customer profile editing for display name, phone, and a default US shipping address used to prefill checkout
- Password-confirmed self-service account deletion with session invalidation while operational order records are preserved
- Email verification before email-matched guest orders are exposed in an account
- Customer order list/detail pages with payment and fulfillment state
- Admin dashboard, customer directory, product create/edit screens, order detail screens, and fulfillment toggles
- Customer order confirmation, staff order notification, payment review, and email verification messages
- Legacy travel-booking pages redirect to the shop and legacy booking mutation endpoints return `410 Gone`

## Local setup

1. Install Node.js 22+ and Bun 1.4+.
2. Install dependencies:
   ```sh
   bun install
   ```
   This repository uses `bun.lock` as its dependency lockfile; use Bun consistently in development and deployment.
3. Copy `.env.example` to `.env` and fill in values.
4. Provision a local or managed PostgreSQL database and set `DATABASE_URL`. For managed PostgreSQL that requires TLS, prefer `sslmode=verify-full` over the legacy `sslmode=require` alias so current and future `pg` versions preserve certificate verification.
5. Run migrations:
   ```sh
   bun run db:migrate
   ```
   The ecommerce migration seeds a small starter catalog using local SVG artwork. Store staff can edit or deactivate those products in the admin area.
6. Set `ADMIN_EMAILS` in `.env` to the owner email, then bootstrap that trusted admin account:
   ```sh
   bun run admin:create owner@example.com "Store Owner"
   ```
   The command creates or promotes a verified admin database account and prints a generated password when one is needed. Store that password securely. For an existing account, add `--reset-password` only when intentionally rotating the password.
7. Start development:
   ```sh
   bun run dev
   ```

The storefront requires database access for catalog pages. Authentication, cart quoting, checkout, webhooks, admin pages, account pages, and scheduled cleanup also require the database.

When `RESEND_API_KEY` is absent outside production, email delivery is simulated and verification links are printed to the server console as development previews. Production missing email configuration is an error.

## Environment variables

| Variable | Purpose |
|---|---|
| `APP_URL` | Canonical application origin used in Stripe redirects, emails, sitemap, and metadata |
| `DATABASE_URL` | PostgreSQL connection string |
| `STRIPE_SECRET_KEY` | Server-side Stripe secret key; never expose it to the browser |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for `/api/stripe/webhook` |
| `RESEND_API_KEY` | Transactional email API key |
| `EMAIL_FROM` | Verified sender used for customer/staff email |
| `STAFF_NOTIFICATION_EMAILS` | Comma-separated staff recipient list |
| `ADMIN_EMAILS` | Comma-separated authoritative admin email list |
| `SHIPPING_FLAT_RATE_CENTS` | Optional integer flat shipping amount in cents; `0` means free shipping |
| `CRON_SECRET` | Bearer secret for the scheduled cleanup endpoint |
| `TRUST_PROXY_HEADERS` | Optional; `true` only for non-Vercel deployments behind a proxy that correctly writes client-IP forwarding headers |
| `TEST_DATABASE_URL` | Optional disposable database for integration tests; name must contain `test` or `integration` |

`ADMIN_EMAILS` plus completed email verification is the effective admin boundary. If an email is removed from the list, that account is treated as a customer even if an older database row or active session says `admin`.

On Vercel, rate limits use platform-controlled client-IP forwarding headers. Outside Vercel, client-supplied forwarding headers are ignored unless `TRUST_PROXY_HEADERS=true`; enable that only when the reverse proxy is configured to overwrite `x-real-ip` or append the immediate client address to `x-forwarded-for`, otherwise attackers could rotate forged IPs to bypass rate limits.

## Catalog and admin operation

Admin accounts are customer accounts whose email address appears in `ADMIN_EMAILS` **and** has completed email verification. This prevents an unverified signup from claiming a configured owner mailbox. The trusted-operator bootstrap command `bun run admin:create <email> [display-name]` can create/promote and verify the first owner account without relying on email delivery; it requires the email to already be present in `ADMIN_EMAILS`. After login, `/admin` provides:

- customer directory grouped across registered accounts and guest checkout emails
- per-customer order inspection
- product creation and editing
- inventory and active/featured controls
- order inspection
- fulfillment state transitions for paid orders

Products cannot currently be deleted through the UI. Set a product inactive instead; this preserves order-item references and historical catalog data. Order item names, images, quantities, and unit prices are snapshotted at purchase time.

## Verification commands

```sh
bun run lint
bun run typecheck
bun run test
bun run build
```

Integration tests run against real PostgreSQL. By default they start isolated embedded PostgreSQL clusters automatically. To test a specific disposable external database instead:

```sh
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/golden_hour_store_test bun run test:integration
```

Playwright public smoke tests can run locally with:

```sh
bun run test:e2e
```

Production-like critical flows require a migrated disposable test database, Stripe test credentials, webhook forwarding, and explicit opt-in. Prepare the disposable database first:

```sh
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/golden_hour_store_test bun run db:migrate
```

Then run the critical suite:

```sh
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/golden_hour_store_test \
STRIPE_SECRET_KEY=sk_test_... \
STRIPE_WEBHOOK_SECRET=whsec_... \
E2E_STRIPE_TEST_MODE=true \
bun run test:e2e -- tests/e2e/critical-flows.spec.ts
```

Run `bun run stripe:listen` in a separate terminal while those tests execute. Never point these tests at production data or live Stripe keys.

## Stripe local webhooks

Install the Stripe CLI, then forward test-mode events:

```sh
bun run stripe:listen
```

Copy the displayed `whsec_...` value into `STRIPE_WEBHOOK_SECRET`. Configure these events at minimum:

- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `refund.created`
- `refund.updated`
- `refund.failed`
- `charge.refund.updated`
- `charge.refunded`

Payment confirmation is webhook-driven. `/checkout/success` only polls application state and is never proof of payment.

## Scheduled cleanup

`vercel.json` configures a ten-minute invocation of `/api/jobs/expire-holds`. Despite the legacy path name, it now expires unpaid store checkout inventory allocations, retries recently missing order-confirmation emails, and deletes expired rate-limit windows, authentication sessions, and email-verification tokens. The endpoint accepts POST and GET for scheduler compatibility and requires `Authorization: Bearer $CRON_SECRET`.

## Important boundaries

- Stripe is the payment system of record; PostgreSQL is the catalog, inventory, order, and authentication system of record.
- Card details are collected only by Stripe-hosted checkout and never touch application infrastructure.
- Browser-submitted prices, product names, inventory, and totals are never trusted.
- Guest checkout remains available; accounts are optional.
- Email-matched guest orders are hidden until the account email is verified.
- Refunds are initiated operationally through Stripe rather than through the current admin UI; Stripe refund webhooks reconcile visible order state.
- Legacy reservation tables remain for historical-data compatibility, but legacy travel booking endpoints are retired and return `410 Gone`.
