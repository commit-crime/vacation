import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, productInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('catalog, cart, fulfillment, and store checkout expiration integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.stubEnv('RESEND_API_KEY', '')
  })

  function adminProductInput(slug = `managed-${crypto.randomUUID().slice(0, 8)}`) {
    return {
      slug,
      name: 'Managed Product',
      summary: 'A managed product summary with enough detail.',
      description: 'A managed product description with enough detail for validation.',
      category: 'Managed goods',
      imagePath: '/media/products/camp-mug.svg',
      imageAlt: 'Managed product image',
      priceCents: 4200,
      compareAtPriceCents: null,
      inventoryCount: 7,
      active: true,
      featured: false
    }
  }

  async function insertProduct(overrides: Parameters<typeof productInsertFixture>[0] = {}) {
    const { products } = await import('@/lib/server/db/schema')
    const rows = await db.insert(products).values(productInsertFixture(overrides)).returning()
    const product = rows[0]
    if (!product) throw new Error('Product fixture was not inserted')
    return product
  }

  async function insertOrder(input: { paymentStatus?: 'pending_payment' | 'paid' | 'payment_expired' | 'payment_failed' | 'payment_review' | 'refunded'; checkoutExpiresAt?: Date | null; paidAt?: Date | null } = {}) {
    const { orders } = await import('@/lib/server/db/schema')
    const rows = await db.insert(orders).values({
      orderNumber: `GH-TEST-${crypto.randomUUID().slice(0, 8)}`,
      customerName: 'Integration Customer',
      customerEmail: 'integration@example.com',
      paymentStatus: input.paymentStatus ?? 'pending_payment',
      fulfillmentStatus: 'unfulfilled',
      subtotalCents: 5000,
      shippingCents: 0,
      totalCents: 5000,
      checkoutPayloadHash: crypto.randomUUID(),
      idempotencyKey: crypto.randomUUID(),
      checkoutExpiresAt: input.checkoutExpiresAt ?? null,
      paidAt: input.paidAt ?? null
    }).returning()
    const order = rows[0]
    if (!order) throw new Error('Order fixture was not inserted')
    return order
  }

  it('creates, updates, lists, and protects unique product slugs for the admin catalog', async () => {
    const { createProduct, getProductForAdmin, listActiveProducts, updateProduct } = await import('@/lib/server/services/catalog')
    const input = adminProductInput('managed-weekender')
    const created = await createProduct(input)

    expect(created.slug).toBe('managed-weekender')
    expect((await listActiveProducts()).map((product) => product.id)).toContain(created.id)

    const updated = await updateProduct(created.id, { ...input, name: 'Managed Weekender', inventoryCount: 3, featured: true })
    expect(updated.name).toBe('Managed Weekender')
    expect(updated.inventoryCount).toBe(3)
    expect(updated.featured).toBe(true)
    expect((await getProductForAdmin(created.id))?.name).toBe('Managed Weekender')
    await expect(createProduct({ ...input, slug: 'MANAGED-WEEKENDER'.toLowerCase() })).rejects.toMatchObject({ code: 'slug_unavailable' })
  })

  it('hides inactive products from public catalog queries', async () => {
    const { getActiveProductBySlug, listActiveProducts } = await import('@/lib/server/services/catalog')
    const active = await insertProduct({ slug: 'active-product', active: true })
    const inactive = await insertProduct({ slug: 'inactive-product', active: false })

    expect((await listActiveProducts()).map((product) => product.id)).toContain(active.id)
    expect((await listActiveProducts()).map((product) => product.id)).not.toContain(inactive.id)
    expect(await getActiveProductBySlug('inactive-product')).toBeNull()
  })

  it('reports unavailable and insufficient-inventory cart issues without trusting client prices', async () => {
    const { quoteCart } = await import('@/lib/server/services/cart')
    const product = await insertProduct({ inventoryCount: 2, priceCents: 1111 })
    const inactive = await insertProduct({ active: false })

    const quote = await quoteCart([
      { productId: product.id, quantity: 3 },
      { productId: inactive.id, quantity: 1 }
    ])

    expect(quote.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ productId: product.id, code: 'insufficient_inventory', availableQuantity: 2 }),
      expect.objectContaining({ productId: inactive.id, code: 'unavailable' })
    ]))
    expect(quote.lines.find((line) => line.product.id === product.id)?.lineTotalCents).toBe(3333)
  })

  it('expires due store checkout inventory holds exactly once', async () => {
    const { expireDueStoreCheckouts } = await import('@/lib/server/services/expire-store-checkouts')
    const { orderItems, products, orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const product = await insertProduct({ inventoryCount: 3 })
    const order = await insertOrder({ checkoutExpiresAt: new Date(Date.now() - 20 * 60_000) })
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

    const first = await expireDueStoreCheckouts(new Date())
    const second = await expireDueStoreCheckouts(new Date())

    expect(first).toMatchObject({ scanned: 1, expiredCount: 1 })
    expect(second.expiredCount).toBe(0)
    const productRows = await db.select().from(products).where(eq(products.id, product.id)).limit(1)
    expect(productRows[0]?.inventoryCount).toBe(5)
    const orderRows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(orderRows[0]?.paymentStatus).toBe('payment_expired')
    expect(orderRows[0]?.inventoryReleasedAt).not.toBeNull()
  })

  it('retries missing order confirmation emails for recently paid orders during cleanup', async () => {
    const { expireDueStoreCheckouts } = await import('@/lib/server/services/expire-store-checkouts')
    const { orders } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const order = await insertOrder({ paymentStatus: 'paid', paidAt: new Date() })

    const result = await expireDueStoreCheckouts(new Date())

    expect(result.orderConfirmationRetryScanCount).toBe(1)
    expect(result.orderConfirmationRetryAttemptCount).toBe(1)
    const rows = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(rows[0]?.customerConfirmationSentAt).not.toBeNull()
    expect(rows[0]?.staffNotificationSentAt).not.toBeNull()
  })

  it('prevents unpaid orders from being marked fulfilled and allows paid fulfillment transitions', async () => {
    const { updateOrderFulfillment } = await import('@/lib/server/services/orders')
    const pending = await insertOrder({ paymentStatus: 'pending_payment' })
    const paid = await insertOrder({ paymentStatus: 'paid' })

    await expect(updateOrderFulfillment(pending.id, 'fulfilled')).rejects.toMatchObject({ code: 'order_not_paid' })
    const fulfilled = await updateOrderFulfillment(paid.id, 'fulfilled')
    expect(fulfilled.fulfillmentStatus).toBe('fulfilled')
    const unfulfilled = await updateOrderFulfillment(paid.id, 'unfulfilled')
    expect(unfulfilled.fulfillmentStatus).toBe('unfulfilled')
  })
})
