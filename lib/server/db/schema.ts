import { sql } from 'drizzle-orm'
import {
  boolean,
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
import { storeFulfillmentStatuses, storePaymentStatuses, userRoles } from '@/lib/shared/types/store'

export const reservationStatusEnum = pgEnum('reservation_status', reservationStatuses)
export const offeringTypeEnum = pgEnum('offering_type', ['package', 'rental'])
export const userRoleEnum = pgEnum('user_role', userRoles)
export const storePaymentStatusEnum = pgEnum('store_payment_status', storePaymentStatuses)
export const storeFulfillmentStatusEnum = pgEnum('store_fulfillment_status', storeFulfillmentStatuses)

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

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull().default('customer'),
    phone: text('phone'),
    shippingAddress: jsonb('shipping_address'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true, mode: 'date' }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    index('users_role_idx').on(table.role)
  ]
)

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' })
  },
  (table) => [
    uniqueIndex('auth_sessions_token_hash_unique').on(table.tokenHash),
    index('auth_sessions_user_id_idx').on(table.userId),
    index('auth_sessions_expires_at_idx').on(table.expiresAt)
  ]
)

export const emailVerificationTokens = pgTable(
  'email_verification_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex('email_verification_tokens_token_hash_unique').on(table.tokenHash),
    index('email_verification_tokens_user_id_idx').on(table.userId)
  ]
)

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    summary: text('summary').notNull(),
    description: text('description').notNull(),
    category: text('category').notNull().default('Goods'),
    imagePath: text('image_path').notNull(),
    imageAlt: text('image_alt').notNull(),
    priceCents: integer('price_cents').notNull(),
    compareAtPriceCents: integer('compare_at_price_cents'),
    inventoryCount: integer('inventory_count').notNull().default(0),
    active: boolean('active').notNull().default(true),
    featured: boolean('featured').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex('products_slug_unique').on(table.slug),
    index('products_active_featured_idx').on(table.active, table.featured),
    index('products_category_idx').on(table.category),
    check('products_price_nonnegative', sql`${table.priceCents} >= 0`),
    check('products_compare_at_nonnegative', sql`${table.compareAtPriceCents} is null or ${table.compareAtPriceCents} >= 0`),
    check('products_inventory_nonnegative', sql`${table.inventoryCount} >= 0`)
  ]
)

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderNumber: text('order_number').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone'),
    paymentStatus: storePaymentStatusEnum('payment_status').notNull().default('pending_payment'),
    fulfillmentStatus: storeFulfillmentStatusEnum('fulfillment_status').notNull().default('unfulfilled'),
    subtotalCents: integer('subtotal_cents').notNull(),
    shippingCents: integer('shipping_cents').notNull(),
    totalCents: integer('total_cents').notNull(),
    amountRefundedCents: integer('amount_refunded_cents').notNull().default(0),
    currency: text('currency').notNull().default('usd'),
    stripeCheckoutSessionId: text('stripe_checkout_session_id'),
    stripePaymentIntentId: text('stripe_payment_intent_id'),
    stripeChargeId: text('stripe_charge_id'),
    stripeRefundId: text('stripe_refund_id'),
    shippingAddress: jsonb('shipping_address'),
    checkoutPayloadHash: text('checkout_payload_hash').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    checkoutExpiresAt: timestamp('checkout_expires_at', { withTimezone: true, mode: 'date' }),
    inventoryReleasedAt: timestamp('inventory_released_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'date' }),
    customerConfirmationSentAt: timestamp('customer_confirmation_sent_at', { withTimezone: true, mode: 'date' }),
    staffNotificationSentAt: timestamp('staff_notification_sent_at', { withTimezone: true, mode: 'date' })
  },
  (table) => [
    uniqueIndex('orders_order_number_unique').on(table.orderNumber),
    uniqueIndex('orders_idempotency_key_unique').on(table.idempotencyKey),
    uniqueIndex('orders_stripe_checkout_session_id_unique').on(table.stripeCheckoutSessionId),
    index('orders_user_id_idx').on(table.userId),
    index('orders_customer_email_idx').on(table.customerEmail),
    index('orders_payment_status_idx').on(table.paymentStatus),
    index('orders_created_at_idx').on(table.createdAt),
    check('orders_subtotal_nonnegative', sql`${table.subtotalCents} >= 0`),
    check('orders_shipping_nonnegative', sql`${table.shippingCents} >= 0`),
    check('orders_total_nonnegative', sql`${table.totalCents} >= 0`),
    check('orders_amount_refunded_nonnegative', sql`${table.amountRefundedCents} >= 0`)
  ]
)

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    productName: text('product_name').notNull(),
    productSlug: text('product_slug').notNull(),
    imagePath: text('image_path').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalCents: integer('line_total_cents').notNull()
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_product_id_idx').on(table.productId),
    check('order_items_quantity_positive', sql`${table.quantity} > 0`),
    check('order_items_unit_price_nonnegative', sql`${table.unitPriceCents} >= 0`),
    check('order_items_line_total_nonnegative', sql`${table.lineTotalCents} >= 0`)
  ]
)

export const processedStripeEvents = pgTable('processed_stripe_events', {
  stripeEventId: text('stripe_event_id').primaryKey(),
  eventType: text('event_type').notNull(),
  reservationId: uuid('reservation_id'),
  orderId: uuid('order_id'),
  processedAt: timestamp('processed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
})

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reservationId: uuid('reservation_id'),
    orderId: uuid('order_id'),
    userId: uuid('user_id'),
    eventType: text('event_type').notNull(),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
  },
  (table) => [
    index('audit_events_reservation_id_idx').on(table.reservationId),
    index('audit_events_order_id_idx').on(table.orderId),
    index('audit_events_user_id_idx').on(table.userId)
  ]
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
export type User = typeof users.$inferSelect
export type AuthSession = typeof authSessions.$inferSelect
export type Product = typeof products.$inferSelect
export type NewProduct = typeof products.$inferInsert
export type Order = typeof orders.$inferSelect
export type OrderItem = typeof orderItems.$inferSelect
