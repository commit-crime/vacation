import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, productInsertFixture, setupIntegrationDatabase, type IntegrationDb } from './helpers/database'

let db: IntegrationDb

function jsonRequest(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
}

describe.skipIf(!integrationTestsEnabled)('store and auth API route integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.stubEnv('RESEND_API_KEY', '')
  })

  it('signup and login set opaque HTTP-only session cookies without exposing password data', async () => {
    const signupRoute = await import('@/app/api/auth/signup/route')
    const loginRoute = await import('@/app/api/auth/login/route')
    const password = 'CorrectHorse123'

    const signupResponse = await signupRoute.POST(jsonRequest('/api/auth/signup', { name: 'Route Customer', email: 'ROUTE@example.com', password }))
    expect(signupResponse.status).toBe(200)
    const signupBody = await signupResponse.json() as { user: Record<string, unknown> }
    expect(signupBody.user).toMatchObject({ email: 'route@example.com', role: 'customer', emailVerified: false })
    expect(signupBody.user).not.toHaveProperty('passwordHash')
    const signupCookie = signupResponse.headers.get('set-cookie') ?? ''
    expect(signupCookie).toContain('golden_hour_session=')
    expect(signupCookie).toContain('HttpOnly')
    expect(signupCookie).toContain('SameSite=lax')
    expect(signupCookie).not.toContain(signupBody.user.id as string)

    const duplicateResponse = await signupRoute.POST(jsonRequest('/api/auth/signup', { name: 'Duplicate', email: 'route@example.com', password }))
    expect(duplicateResponse.status).toBe(409)

    const wrongLogin = await loginRoute.POST(jsonRequest('/api/auth/login', { email: 'route@example.com', password: 'WrongHorse123' }))
    expect(wrongLogin.status).toBe(401)
    const missingLogin = await loginRoute.POST(jsonRequest('/api/auth/login', { email: 'missing@example.com', password }))
    expect(missingLogin.status).toBe(401)
    expect(await missingLogin.json()).toEqual(await wrongLogin.json())

    const loginResponse = await loginRoute.POST(jsonRequest('/api/auth/login', { email: 'route@example.com', password }))
    expect(loginResponse.status).toBe(200)
    expect(loginResponse.headers.get('cache-control')).toContain('no-store')
  })

  it('retired travel booking APIs return 410 without invoking legacy mutation behavior', async () => {
    const getRoutes = await Promise.all([
      import('@/app/api/availability/route'),
      import('@/app/api/booking-status/route'),
      import('@/app/api/offerings/route')
    ])
    for (const route of getRoutes) {
      const response = await route.GET()
      expect(response.status).toBe(410)
      expect((await response.json()).error.code).toBe('travel_storefront_retired')
    }

    const postRoutes = await Promise.all([
      import('@/app/api/checkout/route'),
      import('@/app/api/inquiry/route'),
      import('@/app/api/cancellation/validate/route'),
      import('@/app/api/cancellation/confirm/route')
    ])
    for (const route of postRoutes) {
      const response = await route.POST()
      expect(response.status).toBe(410)
      expect((await response.json()).error.code).toBe('travel_storefront_retired')
    }
  })

  it('cart API validates input shape and returns server-calculated no-store quotes', async () => {
    const cartRoute = await import('@/app/api/store/cart/route')
    const { products } = await import('@/lib/server/db/schema')
    const inserted = await db.insert(products).values(productInsertFixture({ priceCents: 2500, inventoryCount: 4 })).returning()
    const product = inserted[0]
    if (!product) throw new Error('Product fixture failed')

    const invalid = await cartRoute.POST(jsonRequest('/api/store/cart', { items: [{ productId: product.id, quantity: 1, priceCents: 1 }] }))
    expect(invalid.status).toBe(400)

    const response = await cartRoute.POST(jsonRequest('/api/store/cart', { items: [{ productId: product.id, quantity: 2 }, { productId: product.id, quantity: 1 }] }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    const body = await response.json() as { lines: Array<{ quantity: number; lineTotalCents: number }>; subtotalCents: number; totalCents: number; issues: unknown[] }
    expect(body.lines).toHaveLength(1)
    expect(body.lines[0]).toMatchObject({ quantity: 3, lineTotalCents: 7500 })
    expect(body.subtotalCents).toBe(7500)
    expect(body.totalCents).toBe(7500)
    expect(body.issues).toEqual([])
  })

  it('cleanup job requires the configured bearer secret and returns idempotent cleanup counts', async () => {
    const route = await import('@/app/api/jobs/expire-holds/route')
    vi.stubEnv('CRON_SECRET', 'integration-cron-secret')

    const missing = await route.POST(new Request('http://localhost/api/jobs/expire-holds', { method: 'POST' }))
    expect(missing.status).toBe(401)
    const wrong = await route.GET(new Request('http://localhost/api/jobs/expire-holds', { headers: { authorization: 'Bearer wrong-secret' } }))
    expect(wrong.status).toBe(401)

    const response = await route.POST(new Request('http://localhost/api/jobs/expire-holds', {
      method: 'POST',
      headers: { authorization: 'Bearer integration-cron-secret' }
    }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      scanned: 0,
      expiredCount: 0,
      deletedRateLimitWindowCount: 0,
      deletedExpiredSessionCount: 0,
      deletedExpiredVerificationTokenCount: 0
    })
  })

  it('stripe webhook rejects oversized raw bodies before signature processing', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_integration')
    const route = await import('@/app/api/stripe/webhook/route')
    const response = await route.POST(new Request('http://localhost/api/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=invalid' },
      body: 'x'.repeat(1024 * 1024 + 1)
    }))
    expect(response.status).toBe(413)
  })

  it('order status exposes only the narrow public status DTO', async () => {
    const statusRoute = await import('@/app/api/order-status/route')
    const { orders } = await import('@/lib/server/db/schema')
    const sessionId = `cs_test_${crypto.randomUUID()}`
    await db.insert(orders).values({
      orderNumber: 'GH-ROUTE-STATUS',
      customerName: 'Private Customer',
      customerEmail: 'private@example.com',
      paymentStatus: 'pending_payment',
      fulfillmentStatus: 'unfulfilled',
      subtotalCents: 2500,
      shippingCents: 0,
      totalCents: 2500,
      stripeCheckoutSessionId: sessionId,
      checkoutPayloadHash: 'hash',
      idempotencyKey: crypto.randomUUID()
    })

    const response = await statusRoute.GET(new Request(`http://localhost/api/order-status?sessionId=${encodeURIComponent(sessionId)}`))
    expect(response.status).toBe(200)
    const body = await response.json() as Record<string, unknown>
    expect(body).toEqual({ orderNumber: 'GH-ROUTE-STATUS', paymentStatus: 'pending_payment', fulfillmentStatus: 'unfulfilled', totalCents: 2500, currency: 'usd' })
    expect(body).not.toHaveProperty('customerEmail')
    expect(body).not.toHaveProperty('customerName')
  })
})
