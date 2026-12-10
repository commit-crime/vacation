import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, reservationInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('inquiry and expiration integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
  })

  it('accepts a valid inquiry and validates malformed input generically', async () => {
    const { POST } = await import('@/app/api/inquiry/route')
    const valid = {
      name: 'Jordan Smith',
      email: 'jordan@example.com',
      phone: '',
      destinationInterests: 'Costa Rica',
      approximateDates: 'March 2027',
      groupSize: 6,
      budgetRange: '$1,000 per person',
      notes: 'Beach and nightlife.',
      turnstileToken: ''
    }
    const response = await POST(new Request('http://localhost/api/inquiry', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
      body: JSON.stringify(valid)
    }))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ received: true })

    const invalid = await POST(new Request('http://localhost/api/inquiry', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.11' },
      body: JSON.stringify({ ...valid, email: 'not-an-email' })
    }))
    expect(invalid.status).toBe(400)
  })

  it('enforces inquiry rate limits in PostgreSQL', async () => {
    const { consumeRateLimit } = await import('@/lib/server/services/rate-limit')
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await expect(consumeRateLimit({ name: 'inquiry-ip', identity: '203.0.113.20', limit: 6, windowSeconds: 3600 })).resolves.toMatchObject({ allowed: true })
    }
    await expect(consumeRateLimit({ name: 'inquiry-ip', identity: '203.0.113.20', limit: 6, windowSeconds: 3600 })).resolves.toMatchObject({ allowed: false, count: 7 })
    await expect(consumeRateLimit({ name: 'inquiry-ip', identity: '203.0.113.21', limit: 6, windowSeconds: 3600 })).resolves.toMatchObject({ allowed: true, count: 1 })
  })

  it('expires only due holds and cleans elapsed rate-limit windows idempotently', async () => {
    const { expireDueHolds } = await import('@/lib/server/services/expire-holds')
    const { rateLimitWindows, reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { rentalOfferings } = await import('@/lib/server/config/offerings')
    const rental = rentalOfferings()[0]
    if (!rental) throw new Error('Missing rental fixture')
    const base = {
      offeringId: rental.id,
      offeringTitle: rental.title,
      offeringType: 'rental' as const,
      startDate: '2027-05-01',
      endDate: '2027-05-04',
      guestCount: 2,
      amountTotalCents: 1000,
      timezone: rental.timezone
    }
    const inserted = await db.insert(reservations).values([
      reservationInsertFixture({ ...base, status: 'held', holdExpiresAt: new Date(Date.now() - 1000) }),
      reservationInsertFixture({ ...base, status: 'held', holdExpiresAt: new Date(Date.now() + 60_000) })
    ]).returning()
    await db.insert(rateLimitWindows).values({ key: 'expired-window', count: 1, expiresAt: new Date(Date.now() - 1000) })

    const first = await expireDueHolds()
    expect(first.expiredCount).toBe(1)
    expect(first.deletedRateLimitWindowCount).toBe(1)
    const second = await expireDueHolds()
    expect(second.expiredCount).toBe(0)

    const due = await db.select().from(reservations).where(eq(reservations.id, inserted[0]?.id ?? '')).limit(1)
    const active = await db.select().from(reservations).where(eq(reservations.id, inserted[1]?.id ?? '')).limit(1)
    expect(due[0]?.status).toBe('expired')
    expect(active[0]?.status).toBe('held')
  })
})
