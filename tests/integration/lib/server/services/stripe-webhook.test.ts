import type Stripe from 'stripe'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, productInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

const stripeMocks = vi.hoisted(() => ({
  retrieveCheckoutSession: vi.fn(),
  listRefunds: vi.fn(),
  retrievePaymentIntent: vi.fn()
}))

const emailMocks = vi.hoisted(() => ({
  sendOrderConfirmationEmails: vi.fn(),
  sendOrderPaymentReviewAlert: vi.fn(),
  sendStaffAlert: vi.fn()
}))

vi.mock('@/lib/server/services/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/services/stripe')>()
  return {
    ...actual,
    getStripe: () => ({ refunds: { list: stripeMocks.listRefunds }, paymentIntents: { retrieve: stripeMocks.retrievePaymentIntent } }),
    retrieveCheckoutSession: stripeMocks.retrieveCheckoutSession
  }
})

vi.mock('@/lib/server/services/email', () => emailMocks)

let db: IntegrationDb

function stripeEvent(id: string, type: string, object: object) {
  return {
    id,
    type,
    object: 'event',
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 0,
    request: null,
    api_version: null,
    data: { object }
  } as unknown as Stripe.Event
}

describe.skipIf(!integrationTestsEnabled)('store stripe webhook integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.clearAllMocks()
    stripeMocks.listRefunds.mockResolvedValue({ data: [] })
    stripeMocks.retrievePaymentIntent.mockResolvedValue({ metadata: {} })
  })

  async function insertOrder(input: { totalCents?: number; paymentStatus?: 'pending_payment' | 'paid'; sessionId?: string | null; paymentIntentId?: string | null; chargeId?: string | null; shippingAddress?: unknown } = {}) {
    const { orders } = await import('@/lib/server/db/schema')
    const rows = await db.insert(orders).values({
      orderNumber: `GH-WEBHOOK-${crypto.randomUUID().slice(0, 8)}`,
      customerName: 'Webhook Customer',
      customerEmail: 'webhook@example.com',
      paymentStatus: input.paymentStatus ?? 'pending_payment',
      fulfillmentStatus: 'unfulfilled',
      subtotalCents: input.totalCents ?? 5000,
      shippingCents: 0,
      totalCents: input.totalCents ?? 5000,
      stripeCheckoutSessionId: 'sessionId' in input ? input.sessionId : `cs_test_${crypto.randomUUID()}`,
      stripePaymentIntentId: input.paymentIntentId ?? null,
      stripeChargeId: input.chargeId ?? null,
      shippingAddress: input.shippingAddress ?? null,
      checkoutPayloadHash: crypto.randomUUID(),
      idempotencyKey: crypto.randomUUID()
    }).returning()
    const order = rows[0]
    if (!order) throw new Error('Order fixture was not inserted')
    return order
  }

  function paidSessionFor(order: { id: string; stripeCheckoutSessionId: string | null; totalCents: number }, overrides: Record<string, unknown> = {}) {
    if (!order.stripeCheckoutSessionId) throw new Error('Order fixture is missing session id')
    return {
      id: order.stripeCheckoutSessionId,
      object: 'checkout.session',
      payment_status: 'paid',
      amount_total: order.totalCents,
      currency: 'usd',
      metadata: { storeOrderId: order.id },
      payment_intent: { id: `pi_${order.id}`, latest_charge: { id: `ch_${order.id}` } },
      customer_details: { phone: '+15550130000' },
      collected_information: {
        shipping_details: {
          name: 'Webhook Customer',
          address: { line1: '100 Test Street', line2: null, city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' }
        }
      },
      ...overrides
    }
  }

  it('confirms a paid checkout once, stores payment and shipping snapshots, and ignores duplicate deliveries', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ totalCents: 6500 })
    const session = paidSessionFor(order)
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    const first = await processStoreStripeEvent(stripeEvent('evt_store_paid_1', 'checkout.session.completed', { id: session.id }))
    expect(first.duplicate).toBe(false)
    let rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]).toMatchObject({
      paymentStatus: 'paid',
      stripePaymentIntentId: `pi_${order.id}`,
      stripeChargeId: `ch_${order.id}`,
      customerPhone: '+15550130000'
    })
    expect(rows[0]?.shippingAddress).toMatchObject({ line1: '100 Test Street', city: 'Austin', country: 'US' })
    expect(rows[0]?.paidAt).not.toBeNull()
    expect(emailMocks.sendOrderConfirmationEmails).toHaveBeenCalledTimes(1)

    const duplicate = await processStoreStripeEvent(stripeEvent('evt_store_paid_1', 'checkout.session.completed', { id: session.id }))
    expect(duplicate.duplicate).toBe(true)
    await processStoreStripeEvent(stripeEvent('evt_store_paid_2', 'checkout.session.completed', { id: session.id }))
    rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.paymentStatus).toBe('paid')
    expect(emailMocks.sendOrderConfirmationEmails).toHaveBeenCalledTimes(1)
  })

  it('backfills a missing stored checkout session when metadata recovery locates the order', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({
      totalCents: 6500,
      sessionId: null,
      shippingAddress: {
        name: 'Webhook Customer',
        line1: '100 Precollected Street',
        line2: null,
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      }
    })
    const session = {
      id: 'cs_test_metadata_recovery',
      object: 'checkout.session',
      payment_status: 'paid',
      amount_total: order.totalCents,
      currency: 'usd',
      metadata: { storeOrderId: order.id },
      payment_intent: { id: 'pi_metadata_recovery', latest_charge: { id: 'ch_metadata_recovery' } },
      customer_details: { phone: null },
      collected_information: { shipping_details: null }
    }
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    const result = await processStoreStripeEvent(stripeEvent('evt_metadata_recovery', 'checkout.session.completed', { id: session.id }))

    expect(result.orderId).toBe(order.id)
    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]).toMatchObject({
      paymentStatus: 'paid',
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: 'pi_metadata_recovery',
      stripeChargeId: 'ch_metadata_recovery'
    })
    expect(rows[0]?.shippingAddress).toMatchObject({ line1: '100 Precollected Street', postalCode: '78701' })
  })

  it('puts amount mismatches into payment review instead of trusting the webhook', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ totalCents: 6500 })
    const session = paidSessionFor(order, { amount_total: 6400 })
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    await processStoreStripeEvent(stripeEvent('evt_store_review', 'checkout.session.completed', { id: session.id }))

    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.paymentStatus).toBe('payment_review')
    expect(emailMocks.sendOrderPaymentReviewAlert).toHaveBeenCalledTimes(1)
    expect(emailMocks.sendOrderConfirmationEmails).not.toHaveBeenCalled()
  })

  it('puts payment completed after inventory release into payment review', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { releaseOrderInventory } = await import('@/lib/server/services/store-checkout')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ totalCents: 5000 })
    await releaseOrderInventory(order.id, 'payment_expired')
    const session = paidSessionFor(order)
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    await processStoreStripeEvent(stripeEvent('evt_late_paid_review', 'checkout.session.completed', { id: session.id }))

    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.paymentStatus).toBe('payment_review')
    expect(rows[0]?.inventoryReleasedAt).not.toBeNull()
    expect(emailMocks.sendOrderPaymentReviewAlert).toHaveBeenCalledTimes(1)
    expect(emailMocks.sendOrderConfirmationEmails).not.toHaveBeenCalled()
  })

  it('releases inventory exactly once when checkout.session.expired arrives', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orderItems, orders, products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const productRows = await db.insert(products).values(productInsertFixture({ inventoryCount: 3 })).returning()
    const product = productRows[0]
    if (!product) throw new Error('Product fixture was not inserted')
    const order = await insertOrder()
    if (!order.stripeCheckoutSessionId) throw new Error('Missing session id')
    await db.insert(orderItems).values({
      orderId: order.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      imagePath: product.imagePath,
      unitPriceCents: product.priceCents,
      quantity: 2,
      lineTotalCents: product.priceCents * 2
    })

    await processStoreStripeEvent(stripeEvent('evt_store_expired_1', 'checkout.session.expired', { id: order.stripeCheckoutSessionId }))
    await processStoreStripeEvent(stripeEvent('evt_store_expired_2', 'checkout.session.expired', { id: order.stripeCheckoutSessionId }))

    const orderRows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(orderRows[0]?.paymentStatus).toBe('payment_expired')
    expect(orderRows[0]?.inventoryReleasedAt).not.toBeNull()
    const updatedProducts = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(updatedProducts[0]?.inventoryCount).toBe(5)
  })

  it('acknowledges unrelated or malformed checkout sessions without failing webhook processing', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    stripeMocks.retrieveCheckoutSession.mockResolvedValue({
      id: 'cs_test_unrelated',
      object: 'checkout.session',
      payment_status: 'paid',
      amount_total: 100,
      currency: 'usd',
      metadata: { storeOrderId: 'not-a-uuid' }
    })

    const result = await processStoreStripeEvent(stripeEvent('evt_store_unrelated', 'checkout.session.completed', { id: 'cs_test_unrelated' }))
    expect(result.duplicate).toBe(false)
    expect(result.orderId).toBeNull()
  })

  it('reconciles a fully succeeded refund into the refunded payment state', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ paymentStatus: 'paid', paymentIntentId: 'pi_store_refund', chargeId: 'ch_store_refund', totalCents: 5000 })
    stripeMocks.listRefunds.mockResolvedValue({ data: [{ id: 're_store_full', amount: 5000, status: 'succeeded' }] })

    await processStoreStripeEvent(stripeEvent('evt_store_refund', 'refund.updated', {
      id: 're_store_full',
      object: 'refund',
      amount: 5000,
      status: 'succeeded',
      payment_intent: 'pi_store_refund'
    }))

    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.paymentStatus).toBe('refunded')
    expect(rows[0]?.amountRefundedCents).toBe(5000)
    expect(rows[0]?.stripeRefundId).toBe('re_store_full')
  })

  it('reconciles refunds even when refund and checkout completion webhooks arrive out of order', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ totalCents: 5000 })
    stripeMocks.retrievePaymentIntent.mockResolvedValue({ metadata: { storeOrderId: order.id } })
    stripeMocks.listRefunds.mockResolvedValue({ data: [{ id: 're_before_paid_event', amount: 5000, status: 'succeeded' }] })

    await processStoreStripeEvent(stripeEvent('evt_refund_before_completion', 'refund.updated', {
      id: 're_before_paid_event',
      object: 'refund',
      amount: 5000,
      status: 'succeeded',
      payment_intent: 'pi_out_of_order'
    }))

    const session = paidSessionFor(order, { payment_intent: { id: 'pi_out_of_order', latest_charge: { id: 'ch_out_of_order' } } })
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)
    await processStoreStripeEvent(stripeEvent('evt_completion_after_refund', 'checkout.session.completed', { id: session.id }))

    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.paymentStatus).toBe('refunded')
    expect(rows[0]?.amountRefundedCents).toBe(5000)
    expect(rows[0]?.stripePaymentIntentId).toBe('pi_out_of_order')
    expect(emailMocks.sendOrderConfirmationEmails).not.toHaveBeenCalled()
  })

  it('does not regress cumulative refund amounts when charge refund events arrive out of order', async () => {
    const { processStoreStripeEvent } = await import('@/lib/server/services/store-stripe-webhook')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ paymentStatus: 'paid', paymentIntentId: 'pi_store_refund_order', chargeId: 'ch_store_refund_order', totalCents: 5000 })

    await processStoreStripeEvent(stripeEvent('evt_store_charge_refund_full', 'charge.refunded', {
      id: 'ch_store_refund_order',
      object: 'charge',
      amount_refunded: 5000,
      payment_intent: 'pi_store_refund_order'
    }))
    await processStoreStripeEvent(stripeEvent('evt_store_charge_refund_partial_late', 'charge.refunded', {
      id: 'ch_store_refund_order',
      object: 'charge',
      amount_refunded: 2500,
      payment_intent: 'pi_store_refund_order'
    }))

    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.amountRefundedCents).toBe(5000)
    expect(rows[0]?.paymentStatus).toBe('refunded')
  })
})
