# Operations runbook

## 1. Managing the catalog

1. Ensure the owner email is present in `ADMIN_EMAILS`.
2. Bootstrap the trusted owner account with `bun run admin:create owner@example.com "Store Owner"`. The command marks that database account verified/admin and prints a generated password when one is needed. Alternatively, sign up normally and complete email verification; unverified accounts never receive admin access.
3. Log in and open `/admin`.
3. Use **Products** to create or edit catalog entries.
4. Required product data includes slug, copy, category, image, alt text, price, inventory, active flag, and featured flag.
5. Set `active` off to hide a product from the storefront. There is intentionally no delete control in the MVP; order history and product references must remain coherent.
6. Use local product media under `/media/products/...` or HTTPS image URLs. Verify imagery and alt text before activating a product.
7. Inventory changes affect future checkout attempts immediately. Existing paid orders are never rewritten.

## 2. Managing orders

Open `/admin/customers` to search and expand registered accounts or guest checkout emails. Each customer summary groups contact details, account/verification state, collected order value, and links to that customer’s orders.

Open `/admin/orders` and select an order. Staff can inspect:

- customer name/email/phone
- items and purchase-time price snapshots
- subtotal, shipping, total, refunded amount where applicable
- shipping address collected during storefront checkout and attached to the order/PaymentIntent
- payment state and paid timestamp
- fulfillment state

Only `paid` orders can be marked fulfilled. Fulfillment can be reverted to unfulfilled if staff make a mistake. Payment state is not manually editable because Stripe/webhook reconciliation is authoritative.

## 3. Handling payment review orders

`payment_review` means money or inventory facts did not reconcile safely. Treat these orders as urgent.

Common causes:

1. Stripe amount/currency differed from the authoritative order total.
2. Payment completed after the checkout inventory allocation had already been released.

Procedure:

1. Open the order in `/admin/orders`.
2. Inspect `audit_events` for the order ID and review event metadata.
3. Locate the Stripe Checkout Session/payment intent using the stored Stripe identifiers.
4. Confirm whether money was captured and whether inventory is actually available.
5. Either arrange fulfillment manually after confirming inventory or refund in Stripe and contact the customer.
6. Do not mark the order fulfilled until the payment and inventory facts are resolved.

## 4. Refunds

Refunds are initiated in the Stripe Dashboard in this MVP; there is no admin refund button.

1. Locate the payment using the order’s Stripe payment intent/charge ID or checkout metadata.
2. Issue the appropriate refund in Stripe.
3. Stripe refund webhooks update `amount_refunded_cents`.
4. When successful refunds equal or exceed the order total, payment state becomes `refunded`.
5. Failed or canceled refund events trigger staff alert email.

Partial refunds do not automatically change fulfillment state. Staff must decide the appropriate operational outcome.

## 5. Customer account support

Common support questions:

- **Customer cannot see a guest order:** confirm they are logging in with the exact purchase email and that the email is verified. Unverified accounts intentionally cannot see email-matched guest orders.
- **Customer did not receive verification email:** ask them to use **Resend verification email** on `/account`; check Resend logs and spam.
- **Verification link expired:** resend a verification email. Tokens expire after 24 hours and older tokens are superseded.
- **Customer forgot password:** this MVP has no self-service password-reset flow. Any manual reset requires a deliberate operational migration/support procedure before production use.
- **Customer wants account deletion:** customers can delete their own account from `/account` after password confirmation. This deletes the login/profile, saved shipping details, sessions, and verification tokens. Completed order rows remain for payment, tax, fulfillment, and audit requirements, with `orders.user_id` detached by database rule.

Never share another customer’s order details, order IDs, or verification links in support responses.

## 6. Staff and admin email configuration

- `ADMIN_EMAILS` plus completed email verification controls effective application admin access. Remove an email here to revoke admin authorization, including for existing sessions.
- `STAFF_NOTIFICATION_EMAILS` controls operational email recipients. These recipients do not automatically receive admin access.
- After changing either variable, redeploy/restart the application so all server instances use the new environment.

## 7. Webhook verification and troubleshooting

Confirm in Stripe that the endpoint is exactly:

```text
$APP_URL/api/stripe/webhook
```

Required events:

- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `refund.created`
- `refund.updated`
- `refund.failed`
- `charge.refund.updated`
- `charge.refunded`

If orders remain `pending_payment` after successful payment:

1. Check Stripe webhook delivery status and response codes.
2. Confirm the webhook signing secret matches the environment.
3. Inspect deployment logs for `stripe_webhook_processing_failed`.
4. Inspect `audit_events` and `processed_stripe_events` for the event/order.
5. Resend the Stripe event after correcting configuration. Duplicate protection prevents repeated business side effects.

Invalid signatures must remain rejected; never disable signature verification.

## 8. Scheduled cleanup

The scheduler invokes `/api/jobs/expire-holds` every ten minutes. Despite the path name, it now performs store cleanup.

To run manually:

```sh
curl -X POST "$APP_URL/api/jobs/expire-holds" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Expected JSON includes counts for:

- scanned/expired checkout orders
- scanned/attempted order-confirmation retries
- deleted expired rate-limit windows
- deleted expired sessions
- deleted expired verification tokens

The operation is idempotent. If it fails temporarily, Stripe expiry webhooks may still release inventory; conversely the job provides backup when webhook delivery is delayed.

## 9. Email troubleshooting

Order confirmation uses separate customer/staff claim timestamps to avoid duplicate sends while retaining retry ability.

If email fails:

1. Check Resend delivery logs.
2. Confirm `EMAIL_FROM` is a verified sender.
3. Confirm `RESEND_API_KEY` is present in production.
4. Inspect `audit_events` for `email_delivery_failed` rows.
5. Check staff alert email for customer confirmation failures.

Missing Resend configuration is fatal in production but simulated in development.

## 10. Database migrations

- Edit `lib/server/db/schema.ts`.
- Generate SQL with `bun run db:generate`.
- Review generated migration files carefully.
- Apply with `bun run db:migrate` using the target environment’s `DATABASE_URL`.
- Do not regenerate or rewrite already-applied production migrations casually.
- Back up production data before destructive or large migrations.

The initial ecommerce migration seeds starter products. Those rows are ordinary mutable catalog data after migration; edit or deactivate them in admin rather than modifying applied migration history.

## 11. Secret rotation

Rotate in the hosting provider:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `RESEND_API_KEY`
- `DATABASE_URL` credentials
- `CRON_SECRET`

`TOKEN_ENCRYPTION_KEY` belongs to the retired travel booking implementation and is not required by active store flows. If historical reservation artifacts ever need migration or extraction, handle old-key retention through a separate deliberate plan.

## 12. Verification before launch

Run:

```sh
bun run lint
bun run typecheck
bun run test
bun run build
```

Then verify in a staging/test environment:

1. Signup/login/logout.
2. Email verification and resend.
3. Guest checkout with Stripe test card.
4. Signed-in checkout.
5. Expired/abandoned checkout inventory release.
6. Duplicate webhook delivery.
7. Inventory exhaustion/concurrent purchase behavior where practical.
8. Guest order visibility before/after verification.
9. Cross-customer order access denial.
10. Admin product creation/editing.
11. Fulfillment transitions for paid and unpaid orders.
12. Refund reconciliation from Stripe test refunds.
13. Scheduled cleanup authentication and counts.

## 13. Production launch checklist

- Set canonical HTTPS `APP_URL`.
- Configure production database and run migrations.
- Configure live Stripe key and production webhook secret.
- Enable the exact required webhook events.
- Configure verified Resend sender and production staff recipients.
- Configure authoritative `ADMIN_EMAILS`.
- Configure desired `SHIPPING_FLAT_RATE_CENTS`.
- On non-Vercel infrastructure, configure proxy client-IP headers deliberately before setting `TRUST_PROXY_HEADERS=true`; leaving it false buckets direct-deployment traffic as `unknown` rather than trusting forgeable headers.
- Replace starter catalog copy/artwork with owner-approved products or deactivate starter items.
- Confirm owner-approved brand, support email, phone, and customer-facing policy copy in `lib/server/config/site.ts` and the FAQ.
- Confirm no secrets use `NEXT_PUBLIC_`.
- Run one successful Stripe test/staging checkout end-to-end before switching to live mode.
- Confirm exactly one customer confirmation and one staff notification for a paid order.
- Confirm cron execution in deployment logs.
