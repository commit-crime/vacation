# Golden Hour Travel Co. booking site

A unified Next.js App Router application implementing the booking-enabled travel website specified in `PRS.md` and `SRS.md`.

## Stack

- Next.js + React + TypeScript strict mode
- Tailwind CSS, Radix primitives, selective Framer Motion
- PostgreSQL + Drizzle ORM migrations
- Stripe Checkout, signed webhooks, and refunds
- Resend transactional email
- Cloudflare Turnstile for inquiry spam protection
- Vitest and Playwright tests

## Local setup

1. Install Node.js 22+ and npm.
2. Install dependencies:
   ```sh
   npm ci
   ```
3. Copy `.env.example` to `.env` and fill in values. Generate the token encryption key with:
   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
4. Provision a local or managed PostgreSQL database and set `DATABASE_URL`.
5. Run migrations:
   ```sh
   npm run db:migrate
   ```
6. Start development:
   ```sh
   npm run dev
   ```

The public marketing/catalog pages do not require database access, but availability, checkout, cancellation, inquiry rate limiting, webhook processing, and cleanup do.

## Verification commands

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Integration tests run against real PostgreSQL. By default they start an isolated embedded PostgreSQL cluster automatically. To test a specific disposable external database instead, set `TEST_DATABASE_URL`; its database name must contain `test` or `integration`:

```sh
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vacation_test npm run test:integration
```

Playwright public smoke tests can run locally with:

```sh
npm run test:e2e
```

Production-like critical flows require a migrated disposable test database, Stripe test credentials, webhook forwarding, and explicit opt-in:

```sh
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vacation_test \
TOKEN_ENCRYPTION_KEY=base64-encoded-32-byte-key \
STRIPE_SECRET_KEY=sk_test_... \
STRIPE_WEBHOOK_SECRET=whsec_... \
E2E_STRIPE_TEST_MODE=true \
npm run test:e2e -- tests/e2e/critical-flows.spec.ts
```

Run `npm run stripe:listen` in a separate terminal while those tests execute so paid Checkout Sessions can be confirmed by the webhook. Never point these tests at production data or live Stripe keys.

## Stripe local webhooks

Install the Stripe CLI, then forward test-mode events:

```sh
npm run stripe:listen
```

Copy the displayed `whsec_...` value into `STRIPE_WEBHOOK_SECRET`. Configure these events at minimum:

- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `refund.created`
- `refund.updated`
- `refund.failed`
- `charge.refunded`

## Offering/content changes

Canonical commercial configuration lives in `lib/server/config/offerings.ts`. It is validated at build/startup time for identifiers, dates, timezones, pricing, capacity, cancellation-policy shape, and media existence. Changing offerings, prices, blackout dates, policies, copy, or media is a deployment change; there is intentionally no CMS.

Placeholder launch copy and procedurally generated local artwork are included so the application is complete and testable before owner assets arrive. Replace them with owner-supplied brand assets, photography, copy, offering data, testimonials, and legal text before production launch.

## Scheduled cleanup

`vercel.json` configures a ten-minute Vercel cron invocation of `/api/jobs/expire-holds`. The endpoint accepts both POST (documented API) and GET (platform scheduler compatibility), requires `Authorization: Bearer $CRON_SECRET`, expires due holds, records audit events, and deletes old rate-limit windows. Availability does not depend on the cleanup job because expired holds are excluded at query time.

## Important boundaries

- No customer accounts, staff login, CMS, card handling, coupons, taxes, deposits, payment plans, external calendar sync, or admin dashboard.
- Stripe is the payment system of record; PostgreSQL is the inventory/reservation system of record.
- Browser code never receives Stripe secret keys, database credentials, or raw cancellation tokens.
- Fulfillment is webhook-driven; `/booking/success` only polls status and is never proof of payment.
