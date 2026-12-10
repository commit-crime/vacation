import 'server-only'

import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { reservationStatuses } from '@/lib/shared/types/booking'

export const reservationStatusEnum = pgEnum('reservation_status', reservationStatuses)
export const offeringTypeEnum = pgEnum('offering_type', ['package', 'rental'])

export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    offeringId: text('offering_id').notNull(),
    offeringTitle: text('offering_title').notNull(),
    destination: text('destination').notNull().default(''),
    offeringType: offeringTypeEnum('offering_type').notNull(),
    departureId: text('departure_id'),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    guestCount: integer('guest_count').notNull(),
    status: reservationStatusEnum('status').notNull().default('held'),
    holdExpiresAt: timestamp('hold_expires_at', { withTimezone: true, mode: 'date' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone'),
    amountTotalCents: integer('amount_total_cents').notNull(),
    priceSnapshot: jsonb('price_snapshot').notNull(),
    amountRefundedCents: integer('amount_refunded_cents').notNull().default(0),
    currency: text('currency').notNull().default('usd'),
    stripeCheckoutSessionId: text('stripe_checkout_session_id'),
    stripePaymentIntentId: text('stripe_payment_intent_id'),
    stripeChargeId: text('stripe_charge_id'),
    stripeRefundId: text('stripe_refund_id'),
    cancellationTokenHash: text('cancellation_token_hash'),
    cancellationTokenCiphertext: text('cancellation_token_ciphertext'),
    cancellationPolicySnapshot: jsonb('cancellation_policy_snapshot').notNull(),
    policyAcknowledgedAt: timestamp('policy_acknowledged_at', { withTimezone: true, mode: 'date' }),
    timezone: text('timezone').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true, mode: 'date' }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true, mode: 'date' }),
    customerConfirmationSentAt: timestamp('customer_confirmation_sent_at', { withTimezone: true, mode: 'date' }),
    staffNotificationSentAt: timestamp('staff_notification_sent_at', { withTimezone: true, mode: 'date' }),
    cancellationEmailSentAt: timestamp('cancellation_email_sent_at', { withTimezone: true, mode: 'date' }),
    staffCancellationSentAt: timestamp('staff_cancellation_sent_at', { withTimezone: true, mode: 'date' })
  },
  (table) => [
    index('reservations_inventory_idx').on(table.offeringId, table.departureId, table.status, table.startDate, table.endDate),
    index('reservations_offering_id_idx').on(table.offeringId),
    index('reservations_departure_id_idx').on(table.departureId),
    index('reservations_status_idx').on(table.status),
    index('reservations_customer_email_idx').on(table.customerEmail),
    index('reservations_payment_intent_idx').on(table.stripePaymentIntentId),
    index('reservations_cancellation_token_hash_idx').on(table.cancellationTokenHash),
    uniqueIndex('reservations_stripe_checkout_session_id_unique').on(table.stripeCheckoutSessionId),
    uniqueIndex('reservations_idempotency_key_unique').on(table.idempotencyKey),
    check('reservations_guest_count_positive', sql`${table.guestCount} > 0`),
    check('reservations_amount_total_nonnegative', sql`${table.amountTotalCents} >= 0`),
    check('reservations_amount_refunded_nonnegative', sql`${table.amountRefundedCents} >= 0`)
  ]
)

export const processedStripeEvents = pgTable('processed_stripe_events', {
  stripeEventId: text('stripe_event_id').primaryKey(),
  eventType: text('event_type').notNull(),
  reservationId: uuid('reservation_id'),
  processedAt: timestamp('processed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
})

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reservationId: uuid('reservation_id'),
    eventType: text('event_type').notNull(),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (table) => [index('audit_events_reservation_id_idx').on(table.reservationId)]
)

export const rateLimitWindows = pgTable('rate_limit_windows', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
})

export type Reservation = typeof reservations.$inferSelect
export type NewReservation = typeof reservations.$inferInsert
export type AuditEvent = typeof auditEvents.$inferSelect
