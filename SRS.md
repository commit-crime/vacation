# Software Requirements Specification (SRS)

**Project:** Booking-Enabled Travel Website  
**Version:** 0.2 — Draft for implementation  
**Date:** December 10, 2026  
**Companion document:** `PRS.md`

---

## 1. Introduction

### 1.1 Purpose

This document specifies the software architecture, functional behavior, data requirements, interfaces, security controls, error handling, testing requirements, and deployment constraints for the booking-enabled multi-page travel website defined in `PRS.md`.

The product requirements define **what** the product must do. This specification defines the required **system behavior and technical design constraints**.

### 1.2 Scope

The system consists of:

1. A single unified Next.js application providing server-rendered pages, client-side interactivity, and serverless API route handlers.
2. A minimal PostgreSQL reservation database.
3. Stripe Checkout, webhook, and refund integrations.
4. Transactional email delivery.
5. Scheduled cleanup of expired booking holds.

The system does not include customer authentication, staff authentication, a CMS, a custom admin dashboard, payment plans, or external calendar synchronization.

### 1.3 Definitions

| Term | Definition |
|---|---|
| Route handler | A Next.js serverless HTTP endpoint defined in `app/api/**/route.ts`. |
| Server component | A Next.js React component that renders only on the server and never ships its code to the browser. |
| Client component | A Next.js React component marked `'use client'` that hydrates in the browser for interactivity. |
| Server-only module | A TypeScript module that must never be bundled for the browser because it touches secrets, the database, Stripe, or email. |
| Offering | A bookable travel package or vacation rental configured in application configuration. |
| Package | A fixed-date travel product with capacity measured in travelers. |
| Rental | A date-range vacation rental treated as one indivisible unit. |
| Hold | A temporary reservation that blocks inventory while Stripe Checkout is in progress. |
| Reservation | A database record representing a hold, confirmed booking, cancellation, or refund state. |
| Stripe Checkout Session | Stripe-hosted payment flow created by the server. |
| Webhook | Stripe-signed server-to-server event notification. |
| Cancellation token | High-entropy secret sent to the customer by email and used to authorize cancellation. |
| Inventory key | Logical identifier used to lock/check a package departure or rental unit. |

---

## 2. Overall description

### 2.1 Product perspective

The application is a focused custom booking system, not a general travel platform. Stripe remains the system of record for payment state. The application database is the system of record only for inventory and reservation state.

The system intentionally minimizes persistence:

- no customer accounts
- no user table
- no staff authentication
- no CMS database
- no persistent shopping cart
- no payment card data

Server-only offering configuration is the canonical source for public catalog, pricing, availability-rule, and cancellation-policy data. Client components and client-safe configuration are limited to presentation shell/site content that does not need to be transactionally authoritative. The database stores only operational state that cannot safely live in Stripe.

### 2.2 High-level architecture

```text
┌──────────────────────────────────────────────────────────────┐
│ Browser                                                       │
│ Server-rendered HTML + hydrated client components             │
│ Marketing experience + booking/cancellation forms             │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTPS
                ▼
┌──────────────────────────────────────────────────────────────┐
│ Next.js application (single unified deployment)               │
│ App Router pages, server components, and route handlers:      │
│ availability, checkout, cancellation, inquiries, webhooks     │
└───────┬──────────────────────┬──────────────────┬────────────┘
        │                      │                  │
        ▼                      ▼                  ▼
┌───────────────┐      ┌──────────────┐   ┌──────────────┐
│ PostgreSQL    │      │ Stripe       │   │ Resend       │
│ Reservations, │      │ Checkout,    │   │ Transactional│
│ holds, events │      │ webhooks,    │   │ email        │
│               │      │ refunds      │   │              │
└───────────────┘      └──────────────┘   └──────────────┘
```

### 2.3 User classes

1. Anonymous prospective customer.
2. Anonymous paying customer.
3. Owner/staff receiving email notifications and using Stripe Dashboard.
4. Developer/maintainer deploying configuration and monitoring operation.

No user class receives application authentication in the MVP.

---

## 3. Technology requirements

### 3.1 Required stack

| Area | Required technology |
|---|---|
| Application framework | Next.js (App Router) + React + TypeScript |
| Routing | Next.js App Router file-system routing for both pages and API route handlers |
| Rendering | Server-side rendering/static generation by default; client components (`'use client'`) only where interactivity requires them |
| Styling | Tailwind CSS |
| Accessible primitives | Radix UI or equivalent for modal/drawer behavior |
| Animation | Motion/Framer Motion or equivalent, used selectively |
| Forms | React Hook Form |
| Validation | Zod in route handlers (authoritative) and client components (user experience) |
| Date/time handling | Luxon or an equivalent mature IANA-timezone-aware library |
| Backend runtime | Next.js route handlers running on the Node.js runtime within the same application |
| Hosting target | Vercel unless an equivalent Next.js-capable serverless platform is explicitly selected |
| Database | PostgreSQL, preferably Neon or another managed PostgreSQL provider |
| ORM/query layer | Drizzle ORM |
| Payments | Stripe Checkout, Stripe webhooks, Stripe Refunds API |
| Email | Resend or an equivalent transactional email provider |
| Email templates | React Email or typed HTML/text templates |
| Spam protection | Cloudflare Turnstile or equivalent for public inquiry forms |
| End-to-end tests | Playwright |

### 3.2 Versioning policy

1. Dependencies must use pinned or lockfile-controlled versions.
2. Major versions must be stable releases, not nightly/canary builds.
3. Stripe SDK/API behavior must be tested against the configured Stripe account before launch.
4. Dependency choices must favor maintained packages with documented Postgres transaction support.

### 3.3 Architectural constraints

1. Stripe secret keys must only exist in server-side environment variables and must only be referenced from server-side modules (route handlers, server components, and server-only libraries).
2. Browser code must never contain service-role database credentials or Stripe secret keys. Client components must never import server-only modules; because Next.js bundles client components for the browser, any module that touches secrets, the database, Stripe, or email must be protected with the `server-only` package or an equivalent boundary mechanism.
3. Server-rendered payment success pages must not be trusted for fulfillment.
4. Availability queries must be dynamic and must not be cached at the CDN/browser layer. Because Next.js applies framework-level caching, availability and booking-status route handlers must explicitly opt out of caching (for example `export const dynamic = 'force-dynamic'` plus `Cache-Control: no-store`).
5. The system must remain deployable as a small serverless application without containers, workers, Redis, or Kubernetes. The repository must be a single unified Next.js application; there must be no separate top-level `client/` and `server/` application directories.

---

## 4. Application routes and public behavior

The website is a multi-page application. Every public page is a real Next.js App Router route with its own URL, metadata, and server-rendered content. There is no catch-all client-side routing.

### 4.1 Public marketing and booking routes

| Route | Purpose |
|---|---|
| `/` | Home page: brand introduction, featured offerings, trust/social proof, entry points into the catalog |
| `/packages` | Travel package listing page |
| `/packages/[slug]` | Travel package detail page with integrated booking panel |
| `/rentals` | Vacation rental listing page |
| `/rentals/[slug]` | Vacation rental detail page with integrated booking panel |
| `/custom-trip` | Custom-trip inquiry page and form |
| `/faq` | FAQ, policies, and how-booking-works content |
| `/booking/success` | Post-payment return page; displays confirmation state by polling server |
| `/booking/cancelled` | Checkout cancellation/abandonment information page |
| `/cancel/[reservationId]` | Customer cancellation page implemented as a Next.js dynamic route; token is read from URL fragment |
| `*` | Not-found state using the Next.js `not-found` convention |

Requirements:

1. Every marketing/catalog route must be server-rendered or statically generated.
2. Offering detail routes use the configured offering `slug` as the dynamic segment. Unknown or inactive slugs must return a real 404 via `notFound()`.
3. Because offering configuration is static per deployment, listing and detail pages should be statically generated using `generateStaticParams` where practical.
4. Global navigation must expose clear links to home, packages, rentals, custom trip, and FAQ on every public page.
5. Testimonials, social proof, and trust content may be shared across the home page, listing pages, and detail pages rather than isolated in one location.

### 4.2 Home page content

The home page must include:

1. Hero/introduction
2. Featured travel packages with links to detail pages
3. Featured vacation rentals with links to detail pages
4. Custom-trip inquiry entry point linking to `/custom-trip`
5. How booking works summary
6. Testimonials/social proof
7. Contact/footer content

### 4.3 Offering detail page content

Each offering detail page must include:

1. offering title, destination, imagery, and full description
2. dates/departures for packages or availability-relevant rules for rentals
3. pricing explanation, capacity/guest constraints, and what is included
4. the applicable cancellation/refund policy in customer-readable language
5. the integrated booking panel
6. a clear path back to the corresponding listing page

### 4.4 Booking interaction pattern

The booking flow should use an embedded panel, drawer, or modal initiated from the offering detail page. It must:

1. preserve keyboard focus correctly
2. trap focus while open where appropriate
3. restore focus when closed
4. support Escape/close behavior where appropriate
5. prevent interaction with background content while active if implemented as a drawer/modal
6. be usable on mobile without horizontal scrolling

---

## 5. Offering configuration

### 5.1 Configuration source

Offering and content data shall live in version-controlled TypeScript/JSON configuration. There is no CMS in the MVP.

A deployment is required to change offering content, pricing, or configured availability. Runtime reservation state is stored in PostgreSQL.

### 5.2 Configuration model

The implementation should use a typed configuration shape equivalent to the following:

```typescript
type OfferingType = 'package' | 'rental'

type CancellationPolicyConfig =
  | {
      mode: 'full_before_cutoff'
      cutoffDays: number
    }
  | {
      mode: 'non_refundable'
    }

type PackageDepartureConfig = {
  id: string
  startDate: string // ISO date, yyyy-mm-dd
  endDate: string   // ISO date, yyyy-mm-dd
  capacity: number
  pricePerPersonCents: number
  active: boolean
}

type PackageOfferingConfig = {
  id: string
  type: 'package'
  slug: string
  active: boolean
  title: string
  destination: string
  summary: string
  description: string
  imageKeys: string[]
  timezone: string // IANA timezone
  minGuests: number
  maxGuests: number
  departures: PackageDepartureConfig[]
  cancellationPolicy: CancellationPolicyConfig
}

type RentalOfferingConfig = {
  id: string
  type: 'rental'
  slug: string
  active: boolean
  title: string
  destination: string
  summary: string
  description: string
  imageKeys: string[]
  timezone: string // IANA timezone
  nightlyRateCents: number
  fixedFeeCents: number
  minNights: number
  maxNights: number
  maxGuests: number
  blackoutRanges: Array<{ startDate: string; endDate: string }>
  cancellationPolicy: CancellationPolicyConfig
}
```

### 5.3 Configuration validation

At startup/build time, configuration must be validated for:

1. unique offering IDs and slugs
2. valid ISO dates
3. valid IANA timezones
4. positive prices and capacities
5. `endDate` after `startDate`
6. valid cancellation policy shape
7. `minGuests <= maxGuests`
8. `minNights <= maxNights`
9. inactive offerings not being publicly bookable

Invalid configuration must fail the build or deployment rather than silently producing incorrect booking behavior.

### 5.4 Media/assets

1. Owner-supplied images and videos shall be stored as static deployment assets or in a separately configured asset CDN.
2. `imageKeys` in offering configuration must resolve to validated static assets.
3. The MVP does not include browser-based asset upload or media-library management.
4. Large source videos should be compressed/optimized before deployment rather than uploaded directly in original production formats.

---

## 6. Database requirements

### 6.1 Database role

PostgreSQL stores operational state that Stripe cannot safely represent:

- reservation holds
- confirmed bookings
- inventory consumption
- cancellation state
- Stripe webhook idempotency
- refund state
- rate-limit/audit data where required

It does not store customer login credentials or card data.

### 6.2 Reservations table

A `reservations` table shall include at least the following fields:

| Field | Type / constraint | Purpose |
|---|---|---|
| `id` | UUID primary key | Public/internal reservation identifier |
| `offering_id` | text, indexed | Links reservation to configured offering |
| `offering_title` | text | Immutable display title snapshot |
| `offering_type` | text enum: `package`, `rental` | Inventory behavior selector |
| `departure_id` | text nullable, indexed | Fixed package departure identifier; null for rentals |
| `start_date` | date | Booking start date |
| `end_date` | date | Booking end date; exclusive for rental night calculations |
| `guest_count` | integer > 0 | Traveler/guest count |
| `status` | text enum, indexed | Reservation lifecycle state |
| `hold_expires_at` | timestamptz nullable | Expiration for checkout holds |
| `customer_name` | text | Fulfillment contact name |
| `customer_email` | text, indexed | Fulfillment contact email |
| `customer_phone` | text nullable | Optional contact phone |
| `amount_total_cents` | integer >= 0 | Server-calculated total |
| `price_snapshot` | jsonb | Immutable price calculation inputs/breakdown |
| `amount_refunded_cents` | integer >= 0, default 0 | Total refunded amount |
| `currency` | text, default `usd` | MVP always USD |
| `stripe_checkout_session_id` | text nullable, unique | Stripe session linkage |
| `stripe_payment_intent_id` | text nullable, indexed | Stripe payment linkage |
| `stripe_charge_id` | text nullable | Refund linkage |
| `stripe_refund_id` | text nullable | Last known refund ID |
| `cancellation_token_hash` | text nullable, indexed | SHA-256 or stronger hash of cancellation token; generated at payment confirmation |
| `cancellation_token_ciphertext` | text nullable | AES-256-GCM encrypted cancellation token for idempotent email retries/recovery; never plaintext |
| `cancellation_policy_snapshot` | jsonb | Immutable policy at time of booking |
| `policy_acknowledged_at` | timestamptz nullable | Time customer acknowledged cancellation/refund policy before checkout |
| `timezone` | text | IANA timezone snapshot for cancellation calculations |
| `idempotency_key` | text unique | Client/server duplicate-submit protection |
| `created_at` | timestamptz | Creation time |
| `updated_at` | timestamptz | Last update time |
| `confirmed_at` | timestamptz nullable | Payment confirmation time |
| `cancelled_at` | timestamptz nullable | Cancellation time |
| `customer_confirmation_sent_at` | timestamptz nullable | Customer confirmation email idempotency |
| `staff_notification_sent_at` | timestamptz nullable | Staff notification email idempotency |
| `cancellation_email_sent_at` | timestamptz nullable | Customer cancellation email idempotency |
| `staff_cancellation_sent_at` | timestamptz nullable | Staff cancellation email idempotency |

The price snapshot should contain enough information to explain the charged amount without referring to mutable configuration, including unit amounts, guest count or night count, fixed fees, currency, and total.

The implementation should add indexes appropriate for inventory lookup, including a composite index covering at least `offering_id`, `departure_id`, `status`, `start_date`, and `end_date`. Additional indexes may be added after query plans are reviewed.

### 6.3 Processed Stripe events table

A `processed_stripe_events` table shall include:

| Field | Type / constraint |
|---|---|
| `stripe_event_id` | text primary key |
| `event_type` | text |
| `reservation_id` | UUID nullable |
| `processed_at` | timestamptz |

The table exists to make webhook processing idempotent.

### 6.4 Audit events

An `audit_events` table should record important operational transitions:

| Field | Type / constraint |
|---|---|
| `id` | UUID primary key |
| `reservation_id` | UUID nullable, indexed |
| `event_type` | text |
| `metadata` | jsonb |
| `created_at` | timestamptz |

Audit records must not contain raw cancellation tokens, Stripe secret keys, card data, or other secrets.

### 6.5 Rate limiting persistence

The implementation shall use either:

1. a small PostgreSQL-backed fixed-window rate-limit table, or
2. an equivalent deployment-platform rate-limiting mechanism

for checkout, cancellation validation/confirmation, and inquiry endpoints.

### 6.6 Data minimization

1. Do not store card numbers, card expiry, CVC, or bank details.
2. Do not store raw cancellation tokens.
3. Do not store traveler documents or government IDs.
4. Store only customer contact details necessary for booking fulfillment.
5. Do not copy payment card metadata beyond non-sensitive Stripe identifiers.

---

## 7. Reservation lifecycle

### 7.1 Statuses

The implementation shall use the following statuses:

| Status | Meaning | Blocks inventory? | Terminal? |
|---|---|---:|---:|
| `held` | Checkout in progress or hold created | Yes, while unexpired | No |
| `confirmed` | Payment confirmed and booking active | Yes | No |
| `expired` | Checkout hold expired/unpaid | No | Yes, except documented late-paid-webhook path |
| `cancelled_refund_pending` | Cancellation accepted; refund processing | No | No |
| `cancelled_refunded` | Cancellation completed and refund accepted/succeeded | No | Yes |
| `cancelled_refund_failed` | Cancellation accepted but refund failed | No | Yes/exception |
| `cancelled_no_refund` | Cancellation completed without refund | No | Yes |

The exact internal representation may use snake-case or hyphenated equivalents, but the state machine semantics must remain the same.

### 7.2 Allowed transitions

```text
held ──payment confirmed──────────────► confirmed
held ──checkout/session expired───────► expired
confirmed ──refundable cancellation──► cancelled_refund_pending
confirmed ──non-refundable cancel────► cancelled_no_refund
cancelled_refund_pending ──success───► cancelled_refunded
cancelled_refund_pending ──failure───► cancelled_refund_failed
```

As an exception path, an `expired` reservation may transition to `confirmed` only when a verified Stripe webhook proves the customer completed payment before the Checkout Session expired but the fulfillment webhook arrived late. This transition must still pass inventory validation; if inventory can no longer safely accommodate the booking, the payment exception/refund path is required instead.

Implementation may retry `cancelled_refund_failed` through a future operational process, but no automatic retry is required in the MVP.

### 7.3 Duplicate transition protection

1. Receiving the same Stripe event more than once must not repeat side effects.
2. Confirming the same reservation more than once must not send duplicate confirmation emails.
3. Confirming cancellation more than once must not create duplicate Stripe refunds.
4. Terminal states must not transition backward.

---

## 8. Availability and inventory rules

### 8.1 Blocking records

An inventory record blocks availability when:

```text
status = 'confirmed'
OR (status = 'held' AND hold_expires_at > current_timestamp)
```

Cancellation states and expired holds do not block inventory.

Expired holds must be excluded from availability calculations even if the cleanup job has not yet marked them expired.

### 8.2 Package availability

For a fixed package departure:

1. The inventory key is the package departure ID.
2. Capacity is measured in guests.
3. Consumed capacity is the sum of `guest_count` for blocking reservations on that departure.
4. Remaining capacity is `departure.capacity - consumedCapacity`.
5. A requested guest count is available only if it is less than or equal to remaining capacity.

### 8.3 Rental availability

For a rental:

1. The inventory key is the rental offering ID.
2. Each rental is one indivisible unit.
3. Date ranges use half-open interval semantics: `[startDate, endDate)`.
4. A stay from check-in `A` to checkout `B` occupies nights from `A` through `B - 1`.
5. Overlap exists when:

```text
existing.start_date < requested.end_date
AND existing.end_date > requested.start_date
```

6. A back-to-back stay where one checkout date equals another check-in date is allowed.
7. Configured blackout ranges must use the same half-open date semantics and must be treated as unavailable before checking reservations.

### 8.4 Concurrency control

Availability creation must not rely on read-then-write application logic outside a transaction.

The checkout creation flow must:

1. open a PostgreSQL transaction
2. acquire a transaction-scoped advisory lock for the inventory key
3. re-check availability inside the transaction after acquiring the lock
4. insert the `held` reservation
5. commit

The implementation may use `pg_advisory_xact_lock` or an equivalent row/table locking mechanism appropriate to the schema. When using advisory locks, all statements in the critical section must use the same database transaction/connection; mixing the transaction object with a separate pooled client would defeat the lock semantics.

A fast-path availability check may happen before the transaction for user experience, but the transaction-time check is authoritative.

### 8.5 Hold expiration

1. Stripe Checkout Sessions must be created with an explicit `expires_at` timestamp.
2. The Checkout Session expiration should use the minimum practical Stripe-supported duration, currently 30 minutes plus a small safety buffer.
3. `hold_expires_at` should be approximately 15 minutes later than the Checkout Session expiration. This is a fallback window that allows payment-completion webhooks to arrive even when the customer pays near the end of the checkout window.
4. A `checkout.session.expired` webhook should release the hold earlier whenever Stripe confirms that the session expired unpaid.
5. A scheduled job must periodically mark expired `held` reservations as `expired`.
6. Availability logic must not depend solely on the cleanup job.

---

## 9. Pricing rules

### 9.1 Package pricing

```text
totalCents = pricePerPersonCents * guestCount
```

### 9.2 Rental pricing

```text
nightCount = number of nights in [startDate, endDate)
totalCents = nightlyRateCents * nightCount + fixedFeeCents
```

### 9.3 Server authority

1. Prices must be recalculated server-side.
2. Client-submitted prices must be ignored.
3. All monetary arithmetic must use integer cents; floating-point arithmetic must not be used for money.
4. The Stripe Checkout amount must be compared with the server-calculated amount before fulfillment.
5. Currency must be `usd`.

### 9.4 Excluded pricing behavior

The MVP must not implement:

- seasonal rates
- weekend/holiday rates
- demand-based pricing
- occupancy-based price adjustments
- coupons or discounts
- taxes
- gratuities
- security deposits
- payment plans

---

## 10. API requirements

All API responses shall use JSON unless otherwise specified. Validation errors should use a consistent error shape:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Human-readable summary",
    "details": {}
  }
}
```

### 10.1 `GET /api/availability`

Checks availability and returns pricing for a selected offering.

#### Query parameters

```text
offeringId      required
departureId     required for packages, omitted for rentals
startDate       required for rentals, yyyy-mm-dd
endDate         required for rentals, yyyy-mm-dd
guestCount      required integer
```

#### Response example

```json
{
  "available": true,
  "remainingCapacity": 7,
  "nightCount": null,
  "pricing": {
    "currency": "usd",
    "subtotalCents": 120000,
    "fixedFeeCents": 0,
    "totalCents": 120000
  },
  "reasons": []
}
```

If unavailable, `available` must be false and `reasons` must contain machine-readable reasons such as:

- `inactive_offering`
- `invalid_date_range`
- `below_min_nights`
- `above_max_nights`
- `insufficient_capacity`
- `overlapping_reservation`
- `blackout_dates`
- `invalid_guest_count`

Availability responses must include `Cache-Control: no-store`.

### 10.2 `POST /api/checkout`

Creates a hold and Stripe Checkout Session.

#### Request body

```json
{
  "offeringId": "rental-beach-house",
  "departureId": null,
  "startDate": "2027-03-12",
  "endDate": "2027-03-16",
  "guestCount": 4,
  "policyAcknowledged": true,
  "customer": {
    "name": "Jordan Smith",
    "email": "jordan@example.com",
    "phone": "+15555550123"
  },
  "idempotencyKey": "client-generated-uuid"
}
```

#### Successful response

```json
{
  "checkoutUrl": "https://checkout.stripe.com/...",
  "reservationId": "uuid",
  "expiresAt": "2026-12-09T21:00:00.000Z"
}
```

#### Type-specific request rules

1. For packages, `departureId` is required and the server must derive `startDate` and `endDate` from configured departure data. Client-submitted package dates must be ignored or rejected.
2. For rentals, `startDate` and `endDate` are required and `departureId` must be omitted or null.
3. For both types, `guestCount`, customer details, policy acknowledgment, and `idempotencyKey` are required unless explicitly documented otherwise.

#### Required behavior

1. Validate input using a server-side schema.
2. Require `policyAcknowledged` to be true and record the acknowledgment timestamp.
3. Validate customer contact data.
4. Apply endpoint rate limiting.
5. Validate offering type-specific date and guest-count rules.
6. Calculate pricing server-side using integer cents.
7. Acquire inventory lock and re-check availability transactionally.
8. Create a `held` reservation with immutable offering, pricing, timezone, and cancellation-policy snapshots.
9. Create the Stripe Checkout Session server-side.
10. Store the Stripe session ID on the reservation.
11. Return the hosted checkout URL.
12. If Stripe session creation fails, compensate by expiring/cancelling the hold and returning an error.

#### Error responses

| Status | Meaning |
|---|---|
| 400 | Invalid request data |
| 404 | Unknown/inactive offering |
| 409 | Inventory unavailable or idempotency conflict |
| 429 | Rate limited |
| 500 | Unexpected server/payment configuration failure |

### 10.3 `POST /api/stripe/webhook`

Receives Stripe events.

#### Required behavior

1. Read the raw request body. In a Next.js route handler this means using `await request.text()` before any other body parsing so signature verification uses the exact payload bytes.
2. Verify the Stripe signature using `STRIPE_WEBHOOK_SECRET`.
3. Reject invalid signatures with an appropriate non-2xx response.
4. Store/process event IDs idempotently.
5. Never trust event data blindly when fulfillment depends on payment state; retrieve or inspect the relevant Stripe object as appropriate.
6. Return non-2xx for retryable processing failures so Stripe retries.
7. Avoid failing fulfillment because email delivery fails.

#### Required events

At minimum, handle:

- `checkout.session.completed`
- `checkout.session.expired`
- `refund.created`
- `refund.updated`
- `refund.failed`
- `charge.refunded`

Defensive handling may also be implemented for:

- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

although delayed payment methods should be disabled by restricting checkout to card payments.

### 10.4 `GET /api/booking-status`

Returns limited customer-facing booking status for the success page.

#### Query parameters

```text
sessionId required
```

#### Response

```json
{
  "status": "confirmed",
  "offeringTitle": "Cancun Spring Break",
  "startDate": "2027-03-12",
  "endDate": "2027-03-16",
  "guestCount": 2,
  "amountTotalCents": 120000,
  "currency": "usd"
}
```

The endpoint must not return the cancellation token. It may return limited booking details because the Stripe session ID is treated as a bearer-like post-payment reference. It must not expose unrelated customer data.

### 10.5 `POST /api/cancellation/validate`

Validates a cancellation token and returns the customer-facing cancellation summary.

#### Request

```json
{
  "reservationId": "uuid",
  "token": "raw-token-from-url-fragment"
}
```

#### Response

```json
{
  "valid": true,
  "status": "confirmed",
  "offeringTitle": "Cancun Spring Break",
  "startDate": "2027-03-12",
  "endDate": "2027-03-16",
  "guestCount": 2,
  "amountTotalCents": 120000,
  "cancellationOutcome": {
    "eligibleNow": true,
    "refundCents": 120000,
    "message": "This booking is eligible for a full refund if cancelled now."
  }
}
```

Invalid tokens must receive a generic failure response without revealing whether the reservation ID exists.

### 10.6 `POST /api/cancellation/confirm`

Confirms cancellation.

#### Request

```json
{
  "reservationId": "uuid",
  "token": "raw-token-from-url-fragment",
  "confirm": true
}
```

#### Required behavior

1. Validate input and token.
2. Apply strict rate limiting.
3. Load the reservation transactionally.
4. If already cancelled, return the existing outcome idempotently.
5. If not confirmed/active, reject cancellation.
6. Calculate refund eligibility using the policy snapshot and offering timezone.
7. Mark the cancellation accepted and release inventory.
8. If refundable, initiate a Stripe refund.
9. Record refund identifiers/status.
10. Send customer and staff cancellation emails idempotently.
11. Return a customer-safe outcome.

### 10.7 `POST /api/inquiry`

Submits a custom-trip inquiry.

#### Request

```json
{
  "name": "Jordan Smith",
  "email": "jordan@example.com",
  "phone": "+15555550123",
  "destinationInterests": "Costa Rica or Dominican Republic",
  "approximateDates": "March 2027",
  "groupSize": 8,
  "budgetRange": "$800-$1,200 per person",
  "notes": "Interested in beach activities and nightlife.",
  "turnstileToken": "..."
}
```

#### Required behavior

1. Validate all inputs.
2. Verify spam-protection token where configured.
3. Send inquiry to staff email.
4. Return success without exposing internal email/provider errors.
5. Do not create a reservation or payment.

### 10.8 `POST /api/jobs/expire-holds`

Marks expired holds as expired.

#### Required behavior

1. Require a secret bearer token or platform-equivalent cron authentication.
2. Find `held` reservations where `hold_expires_at <= now`.
3. Transition them to `expired`.
4. Record audit events.
5. Return counts for monitoring.
6. Be idempotent and safe to run repeatedly.

### 10.9 `GET /api/offerings`

Returns the public offering catalog needed by browser client components.

#### Required behavior

1. Read canonical non-secret offering/site commercial configuration from the server-only configuration modules described in section 21.
2. Return only customer-safe fields required for rendering and booking interactions.
3. Include offering identifiers, types, titles, descriptions, media references, package departures, rental rules, public pricing inputs, capacity/guest constraints, and cancellation-policy display information as applicable.
4. Exclude internal notes, operational secrets, supplier information, staff contact details, database identifiers, and other non-public implementation data.
5. Availability itself must still be checked through `/api/availability`; catalog responses may be cacheable briefly because configuration changes only on deployment.
6. Client components must obtain public catalog data through this endpoint or through props passed from server components. Server components may read the canonical configuration directly because they execute only on the server. Neither client components nor client-safe modules may import server-only configuration files or maintain a second transactionally authoritative copy of offering pricing/rules.

---

## 11. Stripe integration requirements

### 11.1 Checkout Session creation

Checkout Sessions must:

1. use `mode: 'payment'`
2. use currency `usd`
3. use card payment methods only
4. include server-calculated line items
5. include `client_reference_id` equal to the reservation ID
6. include reservation metadata
7. include customer email when available
8. use a success URL containing `{CHECKOUT_SESSION_ID}`
9. use a cancel URL within the application
10. include an explicit expiration timestamp
11. be created using an appropriate Stripe idempotency key

Line items should be itemized as follows:

1. Packages: one package line item using the configured per-person amount with quantity equal to guest count.
2. Rentals: one nightly-rate line item using the configured nightly amount with quantity equal to night count.
3. Rentals with a fixed fee: one additional fixed-fee line item when `fixedFeeCents` is greater than zero.

Required metadata should include:

```text
reservationId
offeringId
offeringTitle
offeringType
departureId (when applicable)
startDate
endDate
guestCount
```

### 11.2 Payment confirmation

Fulfillment must be webhook-driven.

Before confirming a reservation, the system must verify:

1. the Stripe event signature is valid
2. the event has not already been processed
3. the Checkout Session belongs to a known reservation
4. the session payment status represents successful payment
5. the amount/currency matches the server-calculated reservation amount
6. the reservation is still in a state eligible for confirmation, including the documented late-webhook exception path

Confirmation must acquire the relevant inventory lock and validate in one transaction that transitioning the reservation to `confirmed` will not exceed package capacity or create an overlapping rental reservation. The current reservation must be included correctly in that calculation so it neither double-counts itself nor bypasses inventory because its time-based hold expired while the payment webhook was in flight.

During first-time fulfillment, the system must generate the customer cancellation token, store its validation hash and an encrypted copy, and include the raw token in the confirmation email. Duplicate fulfillment attempts must not regenerate the token or send duplicate emails. Retrying a failed confirmation email may decrypt the stored ciphertext server-side so the same cancellation link can be resent. The raw token must never be persisted in plaintext.

If payment succeeded but fulfillment cannot safely occur, the system must:

1. record the exception
2. initiate or flag for a full refund where appropriate
3. send an urgent staff alert email
4. avoid silently leaving the customer charged without a confirmed reservation

### 11.3 Webhook idempotency

1. Stripe event IDs must be inserted into `processed_stripe_events`.
2. Duplicate event IDs must be treated as already processed.
3. Fulfillment itself must also be reservation-idempotent because different events can overlap.
4. Email side effects must use timestamp fields or equivalent guards to prevent duplicates.

### 11.4 Refund integration

1. Refunds must be created through the Stripe Refunds API using the stored payment intent or charge identifier.
2. Refund amount must be calculated server-side.
3. Refund IDs and amounts must be stored on the reservation.
4. `refund.failed` must transition applicable reservations to `cancelled_refund_failed` and notify staff.
5. `charge.refunded` may be used as reconciliation for refunds initiated manually in Stripe Dashboard.
6. Manual full refunds in Stripe should cause the matching active reservation to be marked cancelled/refunded when it can be unambiguously matched.
7. Partial manual refunds must not automatically cancel an active booking unless explicitly configured; they should generate a staff review notification because partial-refund semantics are outside the MVP policy model.

Stripe's original payment-processing fees may not be returned to the merchant when a payment is refunded. That business cost must be considered in the owner's cancellation policy wording; the application calculates customer refund amounts from the configured policy and does not attempt to recover processor fees.

### 11.5 Payment methods

Checkout must not enable delayed-notification payment methods in the MVP. Card payment methods are required. ACH, wire, buy-now-pay-later, and other asynchronous payment methods are out of scope.

---

## 12. Email requirements

### 12.1 Required emails

| Email | Recipient | Trigger |
|---|---|---|
| Booking confirmation | Customer | Reservation transitions to confirmed |
| New booking notification | Owner/staff | Reservation transitions to confirmed |
| Cancellation outcome | Customer | Cancellation accepted/refund outcome known |
| Cancellation notification | Owner/staff | Cancellation accepted/refund outcome known |
| Refund failure alert | Owner/staff | Stripe refund creation/processing fails |
| Custom-trip inquiry | Owner/staff | Valid inquiry submission |
| Payment/fulfillment exception | Owner/staff | Payment succeeded but booking could not be safely fulfilled |

### 12.2 Booking confirmation content

Customer confirmation emails must include:

- offering title
- destination if applicable
- start/end dates
- guest count
- amount paid and currency
- cancellation policy summary
- cancellation deadline if applicable
- secure cancellation link
- owner contact/support information

The cancellation link must place the raw token in the URL fragment, not the query string:

```text
https://example.com/cancel/<reservationId>#<rawToken>
```

URL fragments are not sent to the server in normal HTTP requests and reduce accidental token exposure in logs/referrers.

### 12.3 Delivery failure handling

1. Email delivery failure must not roll back payment confirmation or cancellation.
2. Email failures must be logged/audited.
3. Customer confirmation email failure should generate a staff alert because the customer may not receive their cancellation link.

---

## 13. Cancellation policy behavior

### 13.1 Policy snapshot

The cancellation policy active at purchase time must be copied into the reservation. Later configuration changes must not retroactively alter existing bookings.

### 13.2 Supported MVP modes

Only the following modes are required:

1. `full_before_cutoff` — full refund when cancellation occurs before the configured cutoff; no refund after the cutoff.
2. `non_refundable` — no automated refund.

Other refund behavior is outside the MVP.

### 13.3 Cutoff calculation

1. Cutoff calculations must use the offering's IANA timezone snapshot.
2. Unless more precise departure times are added later, the cutoff is measured from the start of the booking start date in that timezone.
3. The customer-facing cancellation page must display the outcome before the customer confirms.

### 13.4 Late cancellation behavior

The MVP default is that cancellation after the cutoff is allowed but non-refundable. If the client instead wants late cancellations blocked with a “contact us” outcome, this must be represented as configuration before implementation.

---

## 14. Security requirements

### 14.1 Secrets management

1. Stripe secret keys, webhook secrets, database credentials, token encryption keys, email API keys, cron secrets, and spam-protection secrets must be stored only in server-side environment variables.
2. Only values intended to be public may use the `NEXT_PUBLIC_` prefix, because Next.js inlines `NEXT_PUBLIC_` variables into browser bundles. All secret variables must use unprefixed names so they remain server-only.
3. Secrets must not be committed to source control.

### 14.2 Input validation

1. Every public endpoint must validate input with Zod or an equivalent schema validator.
2. Dates must be validated as real calendar dates.
3. Email, phone, guest count, UUIDs, and offering identifiers must be strictly validated.
4. Unexpected fields may be rejected.

### 14.3 Database safety

1. All SQL access must use parameterized queries/ORM APIs.
2. Inventory mutations must use transactions and locking.
3. Unique constraints must be used for idempotency keys and Stripe session IDs.

### 14.4 Cancellation token security

1. Tokens must be generated using a cryptographically secure random generator.
2. Tokens must be generated during first-time payment confirmation, not during initial checkout creation.
3. Tokens must contain sufficient entropy; at least 128 bits is required.
4. A SHA-256 or stronger hash must be stored for validation.
5. If a recoverable copy is stored, it must be encrypted using authenticated encryption such as AES-256-GCM and a server-only encryption key.
6. Token comparison must use constant-time comparison where practical.
7. Validation endpoints must be rate limited.
8. Tokens must not be written to audit logs, analytics, server logs, or persistent browser storage.

### 14.5 Rate limiting and abuse prevention

Minimum protections:

1. checkout creation rate limit per IP and/or email
2. cancellation validation/confirmation rate limit per IP
3. inquiry submission rate limit and spam token verification
4. generic error responses for invalid cancellation credentials

### 14.6 Transport and headers

The deployment should configure appropriate security headers, including:

- `Strict-Transport-Security` where appropriate at the platform level
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin` or stricter
- restrictive `Permissions-Policy`
- a practical Content Security Policy compatible with required third-party services

Pages and API route handlers are served same-origin from the unified Next.js deployment, so CORS is not required for application traffic and must not be enabled permissively. If a separate-origin consumer is ever introduced, CORS must allow only the configured origin(s) and required methods/headers; a wildcard CORS origin must not be used for state-changing endpoints. Security headers may be configured centrally in `next.config.ts`.

### 14.7 PCI/payment data

1. Card data must only be handled by Stripe-hosted checkout.
2. The application must never collect or transmit raw card details.
3. No payment card data may appear in logs, analytics, emails, or database records.

---

## 15. Performance requirements

1. All public pages should be optimized for fast initial load on modern mobile connections, using server rendering/static generation so meaningful content is present in the initial HTML.
2. Images should be responsive, compressed, lazy-loaded where appropriate, and served in modern formats when practical; `next/image` or equivalent optimization should be used.
3. Motion must not cause meaningful main-thread blocking.
4. Availability endpoints must return quickly under expected low-volume usage.
5. Availability API responses must not be cached.
6. Static assets should be CDN/cache-friendly.
7. Database queries involved in checkout should use appropriate indexes.
8. Third-party scripts must be minimized.
9. Client component JavaScript must be kept lean; interactive islands should hydrate only where needed rather than converting the entire page to client rendering.

Suggested performance targets for production-like testing:

| Metric | Target |
|---|---|
| Largest Contentful Paint | Under 2.5 seconds on a good mobile connection |
| Interaction to Next Paint | Under 200 ms for primary interactions |
| Cumulative Layout Shift | Under 0.1 |
| Availability API | Usually under 500 ms server time |
| Checkout creation API | Usually under 2 seconds excluding unusual provider latency |

These are targets, not guarantees under degraded network or third-party outage conditions.

---

## 16. Accessibility requirements

The application should target WCAG 2.2 AA behavior for core flows.

Required behavior includes:

1. semantic headings and landmarks
2. visible focus states
3. keyboard-operable booking controls
4. correct modal/drawer focus management
5. form labels and useful error messages
6. sufficient color contrast
7. no information conveyed only by color
8. appropriate alternative text for meaningful imagery
9. reduced-motion behavior when the user prefers reduced motion
10. no keyboard traps outside intentional modal focus containment

---

## 17. SEO and shareability requirements

Because the application uses Next.js, all marketing and catalog content must be server-rendered or statically generated so crawlers and social-preview scrapers receive complete HTML without executing client-side JavaScript. The multi-page structure is a core SEO asset: every offering detail page is an individually indexable, shareable URL.

Required:

1. unique document title and meta description for every public page through the Next.js metadata API
2. per-offering detail page metadata generated with `generateMetadata` from canonical configuration, including offering title, destination, and summary
3. Open Graph and social preview metadata through the Next.js metadata API, including per-offering preview images where available
4. semantic HTML content structure present in the server-rendered HTML
5. primary marketing copy implemented as normal text in server-rendered output rather than images or client-only rendering
6. an XML sitemap (`app/sitemap.ts`) covering the home page, listing pages, all active offering detail pages, custom-trip, and FAQ routes
7. canonical URLs for every public page
8. compressed/optimized media
9. utility routes (`/booking/success`, `/booking/cancelled`, `/cancel/[reservationId]`) must use `robots` metadata or equivalent to discourage indexing, because they are transactional rather than marketing content
10. a `robots.ts` or equivalent robots file appropriate for the deployment domain

Should have if trivially achievable from static configuration:

- structured data (JSON-LD) for offerings and the business

Out of scope for MVP:

- multilingual/hreflang SEO
- editorial/blog content marketing infrastructure

---

## 18. Error handling and observability

### 18.1 Customer-facing errors

Errors must be understandable and actionable. Examples:

- selected dates no longer available
- payment could not be started
- cancellation link invalid/expired
- inquiry could not be sent

Customer-facing errors must not expose stack traces, secrets, SQL errors, or internal provider details.

### 18.2 Server logging

Server logs should include enough structured context to debug:

- reservation ID
- offering ID
- Stripe session/event IDs
- error type
- endpoint name

Logs must not include:

- raw cancellation tokens
- full payment card details
- Stripe secret keys
- full webhook secrets
- unnecessary customer personal information

### 18.3 Staff alerts

Staff email alerts are required for operationally significant failures:

1. payment succeeded but fulfillment failed
2. refund failed
3. customer confirmation email failed
4. webhook processing repeatedly fails
5. unexpected inventory/payment amount mismatch

---

## 19. Testing requirements

### 19.1 Unit tests

Required unit coverage areas:

1. package price calculation
2. rental night-count and price calculation
3. rental overlap logic, including back-to-back stays
4. cancellation cutoff calculation in configured timezones
5. cancellation token hashing/validation
6. input validation schemas
7. reservation state-transition guards

### 19.2 Integration tests

Required integration coverage:

1. creating a package hold reduces remaining capacity
2. creating a rental hold blocks overlapping dates
3. two simultaneous checkout attempts cannot both consume the final unit/capacity
4. duplicate client idempotency key does not create duplicate reservations
5. checkout creation without cancellation-policy acknowledgment is rejected
6. duplicate Stripe webhook event does not duplicate fulfillment/emails
7. expired holds stop blocking availability
8. refund creation updates reservation state
9. refund failure transitions to explicit failure state
10. a delayed paid webhook arriving after hold expiration either confirms without overbooking or follows the payment-exception/refund path

### 19.3 End-to-end tests

Required Playwright scenarios:

1. customer books fixed package successfully using Stripe test payment
2. customer books rental successfully using Stripe test payment
3. customer sees unavailable state for sold-out capacity
4. overlapping rental booking is rejected
5. customer cancels a confirmed refundable booking through secure link
6. invalid cancellation token is rejected
7. custom-trip inquiry submits successfully
8. forms are keyboard navigable

### 19.4 Stripe testing

Before launch, verify in Stripe test mode:

1. successful card payment
2. abandoned checkout
3. expired checkout session
4. duplicate webhook delivery
5. refund creation
6. refund failure handling where reproducible
7. webhook signature failure
8. payment amount mismatch handling

The Stripe CLI or equivalent local webhook forwarding must be documented for development.

---

## 20. Deployment and environment requirements

### 20.1 Required environment variables

The implementation will require environment variables equivalent to:

```text
APP_URL
DATABASE_URL
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
TOKEN_ENCRYPTION_KEY
RESEND_API_KEY
EMAIL_FROM
STAFF_NOTIFICATION_EMAILS
TURNSTILE_SECRET_KEY
NEXT_PUBLIC_TURNSTILE_SITE_KEY
CRON_SECRET
```

`NEXT_PUBLIC_TURNSTILE_SITE_KEY` is the only variable in this list intended for the browser. Because pages and API route handlers are served same-origin from the unified Next.js application, no API base URL variable is required.

`TOKEN_ENCRYPTION_KEY` must be a high-entropy server-only key suitable for AES-256 encryption, preferably a base64-encoded 32-byte value. Key rotation must be documented because rotating it without a migration strategy can make stored cancellation-token ciphertext undecryptable.

Additional variables may be added for analytics or deployment-specific behavior.

### 20.2 Deployment environments

At minimum:

1. local development
2. staging/preview connected to Stripe test mode
3. production connected to Stripe live mode

Test and live Stripe credentials must never be mixed.

### 20.3 Routing behavior

Because routes are implemented natively in the Next.js App Router, no SPA-style rewrite rules are required. Direct refreshes, email links, and Stripe redirect links to `/booking/success`, `/booking/cancelled`, and `/cancel/[reservationId]` must load correctly as real application routes, and `/api/*` route handlers must remain distinct from pages. No platform routing configuration may interfere with Stripe webhook delivery to `/api/stripe/webhook`.

### 20.4 Database migrations

1. Database schema changes must use migrations.
2. Production migrations must be reproducible and version-controlled.
3. Destructive migrations must not run automatically without explicit review.

### 20.5 Scheduled jobs

1. A scheduled job must invoke expired-hold cleanup at an appropriate interval.
2. The endpoint must require the configured cron secret or platform-native authentication.
3. Job failure must be visible in deployment logs.

### 20.6 Operational runbook

At launch, provide a short runbook covering:

1. how to deploy content/configuration changes
2. how to view payments/refunds in Stripe
3. how booking metadata appears in Stripe
4. how staff receive booking notifications
5. what to do when a refund failure alert arrives
6. how to rotate API keys/secrets
7. how to rerun or inspect expired-hold cleanup

---

## 21. Required project structure

The repository must be a single unified Next.js application at the repository root. There must be no top-level `client/` or `server/` application directories, no monorepo workspace split between frontend and backend, and no root-level shared source folder. Next.js owns the entire project: pages, client components, server components, API route handlers, configuration, and business logic all live in one application with one build.

The application source lives at the repository root without a `src/` directory, matching the `create-next-app` default layout.

### 21.1 Required layout

```text
/
├── app/
│   ├── layout.tsx                    # root layout: html/body, global nav, footer
│   ├── page.tsx                      # home page
│   ├── not-found.tsx
│   ├── error.tsx
│   ├── sitemap.ts
│   ├── robots.ts
│   ├── packages/
│   │   ├── page.tsx                  # package listing
│   │   └── [slug]/
│   │       └── page.tsx              # package detail + booking panel
│   ├── rentals/
│   │   ├── page.tsx                  # rental listing
│   │   └── [slug]/
│   │       └── page.tsx              # rental detail + booking panel
│   ├── custom-trip/
│   │   └── page.tsx
│   ├── faq/
│   │   └── page.tsx
│   ├── booking/
│   │   ├── success/
│   │   │   └── page.tsx
│   │   └── cancelled/
│   │       └── page.tsx
│   ├── cancel/
│   │   └── [reservationId]/
│   │       └── page.tsx
│   └── api/
│       ├── availability/
│       │   └── route.ts
│       ├── booking-status/
│       │   └── route.ts
│       ├── checkout/
│       │   └── route.ts
│       ├── cancellation/
│       │   ├── validate/
│       │   │   └── route.ts
│       │   └── confirm/
│       │       └── route.ts
│       ├── inquiry/
│       │   └── route.ts
│       ├── jobs/
│       │   └── expire-holds/
│       │       └── route.ts
│       ├── offerings/
│       │   └── route.ts
│       └── stripe/
│           └── webhook/
│               └── route.ts
├── components/
│   ├── ui/                           # generic primitives: button, dialog, input, ...
│   └── layout/                       # site-header, site-footer, primary-nav
├── features/
│   ├── booking/
│   │   ├── components/               # booking-panel, guest-count-field, ...
│   │   └── hooks/
│   ├── cancellation/
│   │   ├── components/
│   │   └── hooks/
│   ├── inquiry/
│   │   ├── components/
│   │   └── hooks/
│   └── marketing/
│       └── components/               # home, listing, and detail page sections
├── lib/
│   ├── server/                       # server-only: must never enter a browser bundle
│   │   ├── config/
│   │   │   ├── offerings.ts          # canonical offering configuration
│   │   │   └── site.ts
│   │   ├── db/
│   │   │   ├── client.ts
│   │   │   ├── schema.ts
│   │   │   └── migrations/
│   │   └── services/
│   │       ├── availability.ts
│   │       ├── checkout.ts
│   │       ├── cancellation.ts
│   │       ├── email.ts
│   │       ├── inquiry.ts
│   │       └── stripe.ts
│   └── shared/                       # isomorphic: safe for server and browser
│       ├── schemas/                  # Zod schemas for API boundaries
│       ├── types/
│       └── utils/
├── public/
│   └── media/                        # optimized static images/video
├── styles/
│   └── globals.css
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── next.config.ts
├── tsconfig.json
├── package.json
├── package-lock.json, pnpm-lock.yaml, bun.lock, or equivalent lockfile
├── PRS.md
└── SRS.md
```

### 21.2 Structural requirements

1. The application must have a single root `package.json` and a single build (`next build`). There must be no separate frontend/backend package builds.
2. All API endpoint handlers must be Next.js route handlers under `app/api/`, running on the Node.js runtime rather than the Edge runtime, because database transactions, Stripe signature verification, and Node-only libraries require the Node.js runtime.
3. Everything under `lib/server/` is server-only. Every entry module in `lib/server/` must import the `server-only` package (or an equivalent guard) so any accidental import from a client component fails the build. Secrets, database access, Stripe usage, email sending, inventory logic, cancellation/refund logic, migrations, and the canonical offering configuration must live only under `lib/server/`.
4. Client components (`'use client'`) must not import anything under `lib/server/`. Data needed by client components must arrive through props from server components or through `/api/` endpoints.
5. Server-side validation in route handlers is authoritative; client-side validation is only for user experience. Shared Zod schemas live in `lib/shared/schemas/` and must contain no secrets or server-only logic.
6. Transactionally important offering data must have exactly one canonical source: `lib/server/config/offerings.ts`. Server components and route handlers read it directly; browser client components receive public catalog data through props or `GET /api/offerings` as described in section 10.9.
7. Client-safe, non-authoritative presentation content such as navigation labels, marketing copy, and asset placement may live in modules under `features/marketing/` or `lib/shared/`, but must never include secrets or authoritative pricing/rules.
8. Server-side business logic must live in reusable modules under `lib/server/services/` rather than being duplicated inside route handlers. Route handlers must be thin adapters that validate input, call services, and shape responses.
9. Files inside `app/` route directories must be thin routing/composition files: `page.tsx` and `layout.tsx` files compose components and wire data; they must not contain business logic, large JSX sections, or duplicated markup. Implementations of page sections live in `features/` or `components/`.
10. Interactive browser behavior (booking panel, date pickers, forms, cancellation token fragment reading) must be implemented in client components, while page shells and marketing content must remain server components unless interactivity genuinely requires otherwise.
11. Offering detail pages should use `generateStaticParams` and `generateMetadata` driven by canonical configuration, because offerings are static per deployment.
12. The root `package.json` must provide scripts for development, build, lint, typecheck, migrations, and tests. TypeScript strict mode must be enabled in `tsconfig.json`.

### 21.3 Naming and file conventions

These conventions are strict; deviations require a documented exception:

1. **Directories and files use lowercase kebab-case**: `booking-panel.tsx`, `site-header.tsx`, `use-availability.ts`, `expire-holds/route.ts`. The only exceptions are Next.js dynamic route segments such as `[slug]` and `[reservationId]`, where the bracketed parameter name is lowercase single-word or camelCase because it becomes a JavaScript property rather than literal URL text.
2. **Framework-reserved filenames are exact and lowercase** as required by Next.js: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`, `sitemap.ts`, `robots.ts`.
3. **React component names are PascalCase and match their file name**: `site-header.tsx` exports `SiteHeader`. One primary component per file.
4. **Hooks live in `use-*.ts` files** and export camelCase functions matching the file name (`use-availability.ts` exports `useAvailability`).
5. **No barrel files.** `index.ts`/`index.tsx` re-export files must not be used in `lib/`, `features/`, or `components/`. All imports reference explicit module paths. This prevents accidental inclusion of server-only modules in browser bundles and keeps dependency graphs explicit.
6. **Path alias `@/`** must be configured in `tsconfig.json` pointing at the repository root, and must be used instead of deep relative imports. Relative imports beyond one level (`../../`) are not allowed.
7. **Test files mirror source names**: unit and integration tests use `*.test.ts`/`*.test.tsx` under `tests/unit/` and `tests/integration/` mirroring the source path; Playwright end-to-end tests use `*.spec.ts` under `tests/e2e/`.
8. **Environment variables use UPPER_SNAKE_CASE.** Server secrets are unprefixed; browser-exposed variables use exactly the `NEXT_PUBLIC_` prefix and nothing else.
9. **Database tables and columns use snake_case**; TypeScript types use PascalCase; runtime values and functions use camelCase. API JSON payloads use camelCase unless an external provider (such as Stripe) dictates otherwise.

---

## 22. External service failure behavior

### 22.1 Stripe unavailable during checkout creation

1. Do not leave a permanent hold.
2. Expire/compensate the hold.
3. Return a customer-safe payment startup error.
4. Log the Stripe error identifier where available.

### 22.2 Database unavailable

1. Checkout and availability must fail closed rather than allowing unverified bookings.
2. Return a customer-safe temporary error.
3. Log the failure for investigation.

### 22.3 Email provider unavailable

1. Do not roll back confirmed bookings solely because email fails.
2. Record the failure.
3. Alert staff for critical customer-facing email failures.

### 22.4 Refund API failure

1. Preserve cancellation state.
2. Mark refund failure explicitly.
3. Alert staff.
4. Do not repeatedly create duplicate refunds.

---

## 23. Requirement traceability summary

| PRS area | SRS implementation area |
|---|---|
| Multi-page public website | Sections 3, 4, 15, 16, 17 |
| Package/rental inventory | Sections 5, 6, 8 |
| Stripe full payment | Sections 9, 10, 11 |
| Instant confirmation | Sections 10, 11, 12 |
| Guest cancellation | Sections 6, 7, 10, 13, 14 |
| Simple refund automation | Sections 11, 13 |
| Custom-trip inquiry | Sections 10, 12 |
| No accounts/login | Sections 2, 6 |
| Security/idempotency | Sections 10, 11, 14 |
| Testing/launch readiness | Sections 19, 20 |

---

## 24. Technical open questions

These do not prevent initial implementation but must be resolved before launch:

1. Exact production hosting account and deployment region.
2. Exact managed PostgreSQL provider.
3. Exact transactional email provider and verified sending domain.
4. Final cancellation policy configuration.
5. Final staff notification recipients.
6. Whether owner requires any read-only operational export beyond Stripe metadata/email notifications.
7. Whether analytics should use Vercel Analytics, Plausible, GA4, or no third-party analytics.
8. Whether Turnstile is required for checkout in addition to inquiry forms.

---

## 25. Implementation acceptance requirements

The implementation is technically complete only when:

1. all required API endpoints exist and validate input
2. database migrations run cleanly
3. package and rental availability rules are enforced transactionally
4. checkout sessions are created server-side with correct amounts and metadata
5. fulfillment is webhook-driven and idempotent
6. duplicate webhook delivery is safe
7. expired holds stop blocking inventory
8. secure cancellation validation and confirmation work
9. refund state transitions are correct
10. customer and staff emails are triggered correctly and idempotently
11. no secrets are exposed in frontend code or source control
12. required unit, integration, and end-to-end tests pass
13. Stripe test-mode flows pass
14. production webhook signing and environment variables are configured
15. the owner receives the operational runbook
16. the unified Next.js application builds as a single project, and server-only modules are verifiably absent from client bundles (enforced by the `server-only` guard or equivalent)
