# Operations runbook

## 1. Deploying content or configuration changes

1. Edit `lib/server/config/offerings.ts` for packages, rentals, dates, capacity, pricing, blackout ranges, cancellation policy, and media references.
2. Edit `lib/server/config/site.ts` for support contact details, brand name, testimonials, and general site content.
3. Replace files under `public/media/` with optimized owner-supplied assets while keeping configured `imageKeys` valid.
4. Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
5. Deploy through the normal Vercel/Git deployment flow. Invalid offering configuration intentionally fails the build.

## 2. Viewing payments and refunds in Stripe

Use the Stripe Dashboard Payments view. Checkout metadata includes:

- `reservationId`
- `offeringId`
- `offeringTitle`
- `offeringType`
- `departureId` when applicable
- `startDate` and `endDate`
- `guestCount`

Search or filter by `reservationId` when investigating a booking. Do not issue partial refunds casually: partial manual refunds do not automatically cancel a booking and trigger staff review semantics. Full manual refunds can reconcile the reservation to `cancelled_refunded` through `charge.refunded`.

## 3. Staff notifications

Staff recipients come from the comma-separated `STAFF_NOTIFICATION_EMAILS` environment variable. Staff emails are sent for:

- confirmed bookings
- cancellations/refund outcomes
- refund failures
- payment/fulfillment exceptions
- custom-trip inquiries
- critical customer confirmation email failures

If recipients change, update the environment variable in every required environment and redeploy or trigger a new deployment as required by the hosting platform.

## 4. Refund failure alert procedure

When a refund failure alert arrives:

1. Open Stripe and locate the reservation using `reservationId` in payment metadata.
2. Inspect the payment intent, charge, refund failure reason, and customer details.
3. Retry the refund manually in Stripe or contact the customer if additional action is needed.
4. If a full manual refund succeeds, `charge.refunded` should reconcile the reservation to `cancelled_refunded`.
5. Record any customer promise or exception outside the automated MVP policy in the business's normal support channel.

## 5. Payment/fulfillment exception procedure

A payment/fulfillment exception means Stripe payment succeeded but the booking could not safely be confirmed, usually because inventory changed or an amount mismatch was detected.

1. Treat the alert as urgent.
2. Check whether the automated full refund was initiated.
3. If refund initiation failed, refund manually in Stripe immediately.
4. Contact the customer with a clear explanation and alternatives.
5. Inspect `audit_events` for the reservation ID and deployment logs for the Stripe event/session IDs.

## 6. Rotating keys and secrets

Rotate secrets in the hosting provider's environment settings:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `RESEND_API_KEY`
- `CRON_SECRET`
- `TURNSTILE_SECRET_KEY`
- `DATABASE_URL` credentials

`TOKEN_ENCRYPTION_KEY` requires special care. Existing `cancellation_token_ciphertext` values cannot be decrypted after the old key is discarded. Before rotating it, either:

1. keep the old key available until all active reservations are complete/cancelled, or
2. implement a migration that decrypts with the old key and re-encrypts with the new key.

Never store raw cancellation tokens in migration scripts, logs, or audit events.

## 7. Expired-hold cleanup

The scheduler invokes `/api/jobs/expire-holds` every ten minutes. To run it manually:

```sh
curl -X POST "$APP_URL/api/jobs/expire-holds" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Expected JSON includes `expiredCount`, `deletedRateLimitWindowCount`, and `inspectedAt`. The endpoint is idempotent. If it fails, inspect deployment logs; availability remains correct in the meantime because expired holds are ignored dynamically.

## 8. Database migrations

- Generate schema changes with `npm run db:generate` after editing `lib/server/db/schema.ts`.
- Review generated SQL before committing.
- Apply migrations with `npm run db:migrate` using the target environment's `DATABASE_URL`.
- Do not run destructive migrations automatically. Review backups and maintenance windows for production.

## 9. Webhook verification before launch

In Stripe test mode and again in production mode:

1. Confirm the webhook endpoint is exactly `$APP_URL/api/stripe/webhook`.
2. Confirm required events are enabled.
3. Test a successful card payment.
4. Test abandoned/expired checkout.
5. Resend a duplicate event and verify no duplicate email/confirmation side effects.
6. Test cancellation/refund behavior.
7. Test an invalid signature and confirm it is rejected.

## 10. Launch checklist

- Replace placeholder copy, testimonials, artwork, legal text, and support contact details with owner-approved content.
- Set production `APP_URL`, database, Stripe live keys, webhook secret, Resend verified sender, staff recipients, Turnstile keys, encryption key, and cron secret.
- Verify no secret uses the `NEXT_PUBLIC_` prefix except `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- Run one package and one rental end-to-end in Stripe test mode.
- Confirm exactly one customer confirmation and one staff notification per payment.
- Confirm cancellation-link behavior and refund reconciliation.
- Confirm production cron execution in deployment logs.
