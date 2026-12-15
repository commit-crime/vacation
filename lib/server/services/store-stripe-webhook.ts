import 'server-only'

import { and, eq, inArray, or, sql } from 'drizzle-orm'
import type Stripe from 'stripe'
import { isUuid } from '@/lib/shared/utils/uuid'
import { getDb } from '@/lib/server/db/client'
import { orders, processedStripeEvents } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { releaseOrderInventory } from '@/lib/server/services/store-checkout'
import { getStripe, retrieveCheckoutSession } from '@/lib/server/services/stripe'

function expandableId(value: string | { id: string } | null | undefined) {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

function paymentIntentIdFromSession(session: Stripe.Checkout.Session) {
  return expandableId(session.payment_intent as string | { id: string } | null)
}

function chargeIdFromSession(session: Stripe.Checkout.Session) {
  const paymentIntent = session.payment_intent
  if (!paymentIntent || typeof paymentIntent === 'string') return null
  return expandableId((paymentIntent as Stripe.PaymentIntent).latest_charge)
}

async function findOrderBySession(session: Stripe.Checkout.Session) {
  const bySessionId = await getDb().select().from(orders).where(eq(orders.stripeCheckoutSessionId, session.id)).limit(1)
  if (bySessionId[0]) return bySessionId[0]
  const metadataOrderId = session.metadata?.storeOrderId
  if (!metadataOrderId || !isUuid(metadataOrderId)) return null
  const rows = await getDb().select().from(orders).where(eq(orders.id, metadataOrderId)).limit(1)
  return rows[0] ?? null
}

function shippingAddressFromSession(session: Stripe.Checkout.Session) {
  const shipping = session.collected_information?.shipping_details
  if (!shipping) return null
  return {
    name: shipping.name ?? null,
    line1: shipping.address?.line1 ?? null,
    line2: shipping.address?.line2 ?? null,
    city: shipping.address?.city ?? null,
    state: shipping.address?.state ?? null,
    postalCode: shipping.address?.postal_code ?? null,
    country: shipping.address?.country ?? null
  }
}

async function confirmPaidStoreCheckoutSession(session: Stripe.Checkout.Session) {
  const order = await findOrderBySession(session)
  if (!order) {
    console.error('stripe_checkout_session_unknown_store_order', { stripeSessionId: session.id })
    return null
  }
  if (order.paymentStatus === 'paid') return order.id

  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    await recordAuditEvent(getDb(), {
      orderId: order.id,
      eventType: 'store_checkout_completion_without_payment',
      metadata: { paymentStatus: session.payment_status, stripeSessionId: session.id }
    })
    return order.id
  }

  const paymentIntentId = paymentIntentIdFromSession(session)
  const chargeId = chargeIdFromSession(session)
  const shippingAddress = shippingAddressFromSession(session)
  const succeededRefundTotal = paymentIntentId ? await totalSucceededRefunds(paymentIntentId) : 0
  const fullyRefunded = succeededRefundTotal >= order.totalCents
  const initialReviewReason = session.amount_total !== order.totalCents || session.currency !== order.currency
    ? `Stripe amount or currency mismatch. Expected ${order.totalCents} ${order.currency}; Stripe reported ${session.amount_total ?? 'unknown'} ${session.currency ?? 'unknown'}.`
    : null

  const confirmation = await getDb().transaction(async (tx) => {
    const lockedRows = await tx.select().from(orders).where(eq(orders.id, order.id)).limit(1).for('update')
    const current = lockedRows[0]
    if (!current || current.paymentStatus === 'paid') return { duplicate: true as const, reviewReason: null, nextPaymentStatus: null }

    const reviewReason = initialReviewReason ?? (current.inventoryReleasedAt ? 'Payment completed after the checkout inventory hold had already been released.' : null)
    const nextPaymentStatus = current.paymentStatus === 'refunded' ? 'refunded' as const : reviewReason ? 'payment_review' as const : fullyRefunded ? 'refunded' as const : 'paid' as const
    const updated = await tx
      .update(orders)
      .set({
        paymentStatus: nextPaymentStatus,
        stripeCheckoutSessionId: current.stripeCheckoutSessionId ?? session.id,
        stripePaymentIntentId: paymentIntentId ?? current.stripePaymentIntentId,
        stripeChargeId: chargeId ?? current.stripeChargeId,
        amountRefundedCents: sql`greatest(${orders.amountRefundedCents}, ${succeededRefundTotal})`,
        customerPhone: session.customer_details?.phone ?? current.customerPhone,
        shippingAddress: shippingAddress ?? current.shippingAddress,
        paidAt: current.paidAt ?? new Date(),
        updatedAt: new Date()
      })
      .where(and(eq(orders.id, order.id), inArray(orders.paymentStatus, ['pending_payment', 'payment_expired', 'payment_failed', 'payment_review', 'refunded'])))
      .returning({ id: orders.id })

    if (!updated[0]) return { duplicate: true as const, reviewReason: null, nextPaymentStatus: null }
    await recordAuditEvent(tx, {
      orderId: order.id,
      eventType: reviewReason ? 'store_order_payment_review_required' : 'store_order_paid',
      metadata: {
        stripeSessionId: session.id,
        paymentIntentId,
        amountTotalCents: order.totalCents,
        refundedBeforeConfirmationCents: succeededRefundTotal,
        reviewReason
      }
    })
    return { duplicate: false as const, reviewReason, nextPaymentStatus }
  })

  if (confirmation.reviewReason) {
    try {
      const { sendOrderPaymentReviewAlert } = await import('@/lib/server/services/email')
      await sendOrderPaymentReviewAlert(order.id, confirmation.reviewReason)
    } catch (error) {
      console.error('store_payment_review_alert_failed', { orderId: order.id, errorType: error instanceof Error ? error.name : 'unknown' })
    }
  } else if (!confirmation.duplicate && confirmation.nextPaymentStatus === 'paid') {
    try {
      const { sendOrderConfirmationEmails } = await import('@/lib/server/services/email')
      await sendOrderConfirmationEmails(order.id)
    } catch (error) {
      console.error('order_confirmation_email_workflow_failed', { orderId: order.id, errorType: error instanceof Error ? error.name : 'unknown' })
    }
  }

  return order.id
}

async function handleCheckoutSessionCompleted(event: Stripe.Event) {
  const eventSession = event.data.object as Stripe.Checkout.Session
  const session = await retrieveCheckoutSession(eventSession.id)
  return confirmPaidStoreCheckoutSession(session)
}

async function handleCheckoutSessionExpired(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session
  const rows = await getDb().select().from(orders).where(eq(orders.stripeCheckoutSessionId, session.id)).limit(1)
  const order = rows[0]
  if (!order) return null
  const released = await releaseOrderInventory(order.id, 'payment_expired')
  if (released) {
    await recordAuditEvent(getDb(), {
      orderId: order.id,
      eventType: 'store_checkout_session_expired',
      metadata: { stripeSessionId: session.id }
    })
  }
  return order.id
}

async function handleAsyncPaymentFailed(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session
  const rows = await getDb().select().from(orders).where(eq(orders.stripeCheckoutSessionId, session.id)).limit(1)
  const order = rows[0]
  if (!order) return null
  const released = await releaseOrderInventory(order.id, 'payment_failed')
  if (released) {
    await recordAuditEvent(getDb(), {
      orderId: order.id,
      eventType: 'store_checkout_async_payment_failed',
      metadata: { stripeSessionId: session.id }
    })
  }
  return order.id
}

async function totalSucceededRefunds(paymentIntentId: string) {
  const refunds = await getStripe().refunds.list({ payment_intent: paymentIntentId, limit: 100 })
  return refunds.data.filter((refund) => refund.status === 'succeeded').reduce((sum, refund) => sum + refund.amount, 0)
}

async function findOrderByPaymentIntentMetadata(paymentIntentId: string | null) {
  if (!paymentIntentId) return null
  const paymentIntent = await getStripe().paymentIntents.retrieve(paymentIntentId)
  const metadataOrderId = paymentIntent.metadata?.storeOrderId
  if (!metadataOrderId || !isUuid(metadataOrderId)) return null
  const rows = await getDb().select().from(orders).where(eq(orders.id, metadataOrderId)).limit(1)
  return rows[0] ?? null
}

async function findOrderForRefund(refund: Stripe.Refund) {
  const paymentIntentId = expandableId(refund.payment_intent)
  const chargeId = expandableId(refund.charge)
  const conditions = [eq(orders.stripeRefundId, refund.id)]
  if (paymentIntentId) conditions.push(eq(orders.stripePaymentIntentId, paymentIntentId))
  if (chargeId) conditions.push(eq(orders.stripeChargeId, chargeId))
  const rows = await getDb().select().from(orders).where(or(...conditions)).limit(1)
  return rows[0] ?? await findOrderByPaymentIntentMetadata(paymentIntentId)
}

async function handleRefundEvent(event: Stripe.Event) {
  const refund = event.data.object as Stripe.Refund
  const order = await findOrderForRefund(refund)
  if (!order) return null

  const paymentIntentId = expandableId(refund.payment_intent) ?? order.stripePaymentIntentId
  const succeededTotal = paymentIntentId ? await totalSucceededRefunds(paymentIntentId) : order.amountRefundedCents
  const fullyRefunded = succeededTotal >= order.totalCents
  const nextStatus = refund.status === 'succeeded' && fullyRefunded ? 'refunded' as const : order.paymentStatus

  await getDb()
    .update(orders)
    .set({
      stripeRefundId: order.stripeRefundId ?? refund.id,
      stripePaymentIntentId: order.stripePaymentIntentId ?? paymentIntentId,
      amountRefundedCents: sql`greatest(${orders.amountRefundedCents}, ${succeededTotal})`,
      paymentStatus: nextStatus,
      updatedAt: new Date()
    })
    .where(eq(orders.id, order.id))

  await recordAuditEvent(getDb(), {
    orderId: order.id,
    eventType: `store_stripe_${event.type.replaceAll('.', '_')}`,
    metadata: { refundId: refund.id, refundStatus: refund.status, amountCents: refund.amount, fullyRefunded }
  })

  if ((refund.status === 'failed' || refund.status === 'canceled') && order.paymentStatus !== 'refunded') {
    const { sendStaffAlert } = await import('@/lib/server/services/email')
    await sendStaffAlert('Order refund failure needs attention', `Order ${order.orderNumber}: Stripe refund ${refund.id} has status ${refund.status}.`)
  }
  return order.id
}

async function findOrderForCharge(charge: Stripe.Charge) {
  const paymentIntentId = expandableId(charge.payment_intent)
  const conditions = [eq(orders.stripeChargeId, charge.id)]
  if (paymentIntentId) conditions.push(eq(orders.stripePaymentIntentId, paymentIntentId))
  const rows = await getDb().select().from(orders).where(or(...conditions)).limit(1)
  return rows[0] ?? await findOrderByPaymentIntentMetadata(paymentIntentId)
}

async function handleChargeRefunded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge
  const order = await findOrderForCharge(charge)
  if (!order) return null

  const paymentIntentId = expandableId(charge.payment_intent) ?? order.stripePaymentIntentId
  const fullyRefunded = charge.amount_refunded >= order.totalCents
  await getDb()
    .update(orders)
    .set({
      stripeChargeId: order.stripeChargeId ?? charge.id,
      stripePaymentIntentId: order.stripePaymentIntentId ?? paymentIntentId,
      amountRefundedCents: sql`greatest(${orders.amountRefundedCents}, ${charge.amount_refunded})`,
      paymentStatus: fullyRefunded ? 'refunded' : order.paymentStatus,
      updatedAt: new Date()
    })
    .where(eq(orders.id, order.id))

  await recordAuditEvent(getDb(), {
    orderId: order.id,
    eventType: 'store_stripe_charge_refunded',
    metadata: { chargeId: charge.id, amountRefundedCents: charge.amount_refunded, fullyRefunded }
  })
  return order.id
}

async function handleStoreStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return handleCheckoutSessionCompleted(event)
    case 'checkout.session.expired':
      return handleCheckoutSessionExpired(event)
    case 'checkout.session.async_payment_failed':
      return handleAsyncPaymentFailed(event)
    case 'refund.created':
    case 'refund.updated':
    case 'charge.refund.updated':
    case 'refund.failed':
      return handleRefundEvent(event)
    case 'charge.refunded':
      return handleChargeRefunded(event)
    default:
      return null
  }
}

export async function processStoreStripeEvent(event: Stripe.Event) {
  const claimed = await getDb()
    .insert(processedStripeEvents)
    .values({ stripeEventId: event.id, eventType: event.type, processedAt: new Date() })
    .onConflictDoNothing()
    .returning({ stripeEventId: processedStripeEvents.stripeEventId })

  if (!claimed[0]) return { duplicate: true as const }

  try {
    const orderId = await handleStoreStripeEvent(event)
    if (orderId) {
      await getDb().update(processedStripeEvents).set({ orderId }).where(eq(processedStripeEvents.stripeEventId, event.id))
    }
    return { duplicate: false as const, orderId }
  } catch (error) {
    await getDb().delete(processedStripeEvents).where(eq(processedStripeEvents.stripeEventId, event.id))
    throw error
  }
}
