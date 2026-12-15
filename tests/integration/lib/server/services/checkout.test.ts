import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, productInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'
import type { StoreCheckoutRequestInput } from '@/lib/shared/schemas/store'

const stripeMocks = vi.hoisted(() => ({
  createStoreCheckoutSession: vi.fn(),
  retrieveCheckoutSession: vi.fn()
}))

vi.mock('@/lib/server/services/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/services/stripe')>()
  return {
    ...actual,
    createStoreCheckoutSession: stripeMocks.createStoreCheckoutSession,
    retrieveCheckoutSession: stripeMocks.retrieveCheckoutSession
  }
})

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('store checkout integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.clearAllMocks()
    vi.stubEnv('SHIPPING_FLAT_RATE_CENTS', '599')
    stripeMocks.createStoreCheckoutSession.mockImplementation(async (input: { orderId: string }) => ({
      id: `cs_test_${input.orderId}`,
      url: `https://checkout.stripe.test/cs_test_${input.orderId}`
    }))
    stripeMocks.retrieveCheckoutSession.mockImplementation(async (id: string) => ({
      id,
      status: 'open',
      url: `https://checkout.stripe.test/${id}`,
      expires_at: Math.floor(Date.now() / 1000) + 1800
    }))
  })

  async function insertProduct(overrides: Parameters<typeof productInsertFixture>[0] = {}) {
    const { products } = await import('@/lib/server/db/schema')
    const rows = await db.insert(products).values(productInsertFixture(overrides)).returning()
    const product = rows[0]
    if (!product) throw new Error('Product fixture was not inserted')
    return product
  }

  function checkoutInput(productId: string, quantity = 1, overrides: Partial<StoreCheckoutRequestInput> = {}): StoreCheckoutRequestInput {
    return {
      items: [{ productId, quantity }],
      customer: { name: 'Integration Customer', email: `customer-${crypto.randomUUID()}@example.com` },
      shippingAddress: {
        name: 'Integration Customer',
        line1: '100 Test Street',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      },
      idempotencyKey: crypto.randomUUID(),
      ...overrides
    }
  }

  it('quotes duplicate cart lines as one line with server pricing and shipping', async () => {
    const { quoteCart } = await import('@/lib/server/services/cart')
    const product = await insertProduct({ priceCents: 2500 })

    const quote = await quoteCart([
      { productId: product.id, quantity: 1 },
      { productId: product.id, quantity: 2 }
    ])

    expect(quote.lines).toHaveLength(1)
    expect(quote.lines[0]?.quantity).toBe(3)
    expect(quote.lines[0]?.lineTotalCents).toBe(7500)
    expect(quote.subtotalCents).toBe(7500)
    expect(quote.shippingCents).toBe(599)
    expect(quote.totalCents).toBe(8099)
    expect(quote.issues).toEqual([])
  })

  it('creates an order, decrements inventory atomically, and stores purchased snapshots', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { orderItems, orders, products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 4, priceCents: 3000, name: 'Snapshot Product' })
    const input = checkoutInput(product.id, 2)

    const result = await createStoreCheckout(input)

    expect(result.checkoutUrl).toContain('https://checkout.stripe.test/')
    const orderRows = await db.select().from(orders).where(eq(orders.id, result.orderId)).limit(1)
    const order = orderRows[0]
    expect(order).toMatchObject({
      paymentStatus: 'pending_payment',
      fulfillmentStatus: 'unfulfilled',
      subtotalCents: 6000,
      shippingCents: 599,
      totalCents: 6599,
      stripeCheckoutSessionId: `cs_test_${result.orderId}`,
      shippingAddress: {
        name: 'Integration Customer',
        line1: '100 Test Street',
        line2: null,
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      }
    })
    expect(stripeMocks.createStoreCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({
      shippingAddress: expect.objectContaining({ line1: '100 Test Street', postalCode: '78701' })
    }))
    const itemRows = await db.select().from(orderItems).where(eq(orderItems.orderId, result.orderId))
    expect(itemRows[0]).toMatchObject({ productName: 'Snapshot Product', unitPriceCents: 3000, quantity: 2, lineTotalCents: 6000 })
    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(2)
  })

  it('rejects carts whose server-calculated subtotal exceeds the supported safe order maximum', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const product = await insertProduct({ inventoryCount: 20, priceCents: 600_000 })

    await expect(createStoreCheckout(checkoutInput(product.id, 20))).rejects.toMatchObject({ code: 'cart_total_exceeded' })
    expect(stripeMocks.createStoreCheckoutSession).not.toHaveBeenCalled()
  })

  it('prevents simultaneous checkout attempts from consuming the final unit twice', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 1 })
    const first = checkoutInput(product.id, 1)
    const second = checkoutInput(product.id, 1)

    const results = await Promise.allSettled([createStoreCheckout(first), createStoreCheckout(second)])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
    const rejection = results.find((result) => result.status === 'rejected')
    expect(rejection?.status === 'rejected' ? rejection.reason : null).toMatchObject({ code: expect.stringMatching(/^(inventory_unavailable|cart_validation_failed)$/) })
    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(0)
  })

  it('serializes concurrent identical idempotent submissions while Stripe startup is still in progress', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { orders, products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 5 })
    const input = checkoutInput(product.id, 2)
    let resolveStripeSession: ((value: { id: string; url: string }) => void) | undefined
    stripeMocks.createStoreCheckoutSession.mockImplementationOnce(async (sessionInput: { orderId: string }) => await new Promise<{ id: string; url: string }>((resolve) => {
      resolveStripeSession = resolve
      void sessionInput
    }))

    const firstPromise = createStoreCheckout(input)
    while (!stripeMocks.createStoreCheckoutSession.mock.calls.length) await new Promise((resolve) => setTimeout(resolve, 5))
    const secondPromise = createStoreCheckout(input)
    resolveStripeSession?.({ id: 'cs_test_concurrent', url: 'https://checkout.stripe.test/cs_test_concurrent' })
    const [first, second] = await Promise.all([firstPromise, secondPromise])

    expect(second.orderId).toBe(first.orderId)
    expect(second.checkoutUrl).toBe(first.checkoutUrl)
    const orderRows = await db.select().from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey))
    expect(orderRows).toHaveLength(1)
    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(3)
  })

  it('replays the same checkout for a repeated idempotency key without double-decrementing inventory', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { orders, products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 5 })
    const input = checkoutInput(product.id, 2)

    const first = await createStoreCheckout(input)
    const second = await createStoreCheckout(input)

    expect(second.orderId).toBe(first.orderId)
    expect(second.checkoutUrl).toBe(first.checkoutUrl)
    expect(await db.select().from(orders)).toHaveLength(1)
    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(3)
    expect(stripeMocks.createStoreCheckoutSession).toHaveBeenCalledTimes(1)
  })

  it('replays the exact same client checkout payload despite server-side price drift', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 5, priceCents: 3000 })
    const input = checkoutInput(product.id, 1)
    const first = await createStoreCheckout(input)

    await db.update(products).set({ priceCents: 3500 }).where(eq(products.id, product.id))
    const replayed = await createStoreCheckout(input)

    expect(replayed.orderId).toBe(first.orderId)
    expect(replayed.checkoutUrl).toBe(first.checkoutUrl)
  })

  it('sends an exact replay of an already-completed checkout session to the order success page instead of offering a duplicate checkout', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const product = await insertProduct({ inventoryCount: 5 })
    const input = checkoutInput(product.id, 1)
    const first = await createStoreCheckout(input)
    stripeMocks.retrieveCheckoutSession.mockResolvedValueOnce({
      id: `cs_test_${first.orderId}`,
      status: 'complete',
      url: null,
      expires_at: Math.floor(Date.now() / 1000) - 10
    })

    const replayed = await createStoreCheckout(input)

    expect(replayed.orderId).toBe(first.orderId)
    expect(replayed.checkoutUrl).toContain(`/checkout/success?session_id=cs_test_${first.orderId}`)
  })

  it('rejects reuse of an idempotency key with a different cart fingerprint', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const product = await insertProduct({ inventoryCount: 5 })
    const first = checkoutInput(product.id, 1)
    await createStoreCheckout(first)

    await expect(createStoreCheckout(checkoutInput(product.id, 2, { idempotencyKey: first.idempotencyKey, customer: first.customer }))).rejects.toMatchObject({ code: 'idempotency_conflict' })
  })


  it('includes shipping details in the checkout idempotency fingerprint', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const product = await insertProduct({ inventoryCount: 5 })
    const first = checkoutInput(product.id, 1)
    await createStoreCheckout(first)

    await expect(createStoreCheckout(checkoutInput(product.id, 1, {
      idempotencyKey: first.idempotencyKey,
      customer: first.customer,
      shippingAddress: { ...first.shippingAddress, line1: '200 Different Street' }
    }))).rejects.toMatchObject({ code: 'idempotency_conflict' })
  })

  it('compensates inventory when Stripe checkout startup fails', async () => {
    const { createStoreCheckout } = await import('@/lib/server/services/store-checkout')
    const { orders, products } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 5 })
    const input = checkoutInput(product.id, 2)
    stripeMocks.createStoreCheckoutSession.mockRejectedValueOnce(new Error('stripe unavailable'))

    await expect(createStoreCheckout(input)).rejects.toMatchObject({ code: 'payment_startup_failed' })

    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(5)
    const orderRows = await db.select().from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey)).limit(1)
    expect(orderRows[0]?.paymentStatus).toBe('payment_failed')
    expect(orderRows[0]?.inventoryReleasedAt).not.toBeNull()
  })
})
