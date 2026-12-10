import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, reservationInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

const stripeMocks = vi.hoisted(() => ({
  createCheckoutSession: vi.fn(),
  retrieveCheckoutSession: vi.fn(),
  expireCheckoutSession: vi.fn(),
  createRefund: vi.fn()
}))

vi.mock('@/lib/server/services/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/services/stripe')>()
  return {
    ...actual,
    createCheckoutSession: stripeMocks.createCheckoutSession,
    retrieveCheckoutSession: stripeMocks.retrieveCheckoutSession,
    expireCheckoutSession: stripeMocks.expireCheckoutSession,
    createRefund: stripeMocks.createRefund
  }
})

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('checkout inventory integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.clearAllMocks()
    stripeMocks.createCheckoutSession.mockImplementation(async (input: { reservation: { id: string } }) => ({
      id: `cs_test_${input.reservation.id}`,
      url: `https://checkout.stripe.test/${input.reservation.id}`
    }))
    stripeMocks.retrieveCheckoutSession.mockImplementation(async (id: string) => ({
      id,
      status: 'open',
      url: `https://checkout.stripe.test/${id}`,
      expires_at: Math.floor(Date.now() / 1000) + 1800
    }))
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64')
  })

  async function createPackageInput(guestCount = 1, idempotencyKey = crypto.randomUUID()) {
    const { packageOfferings } = await import('@/lib/server/config/offerings')
    const offering = packageOfferings()[0]
    const departure = offering?.departures[0]
    if (!offering || !departure) throw new Error('Missing package fixture')
    return {
      input: {
        offeringId: offering.id,
        departureId: departure.id,
        startDate: null,
        endDate: null,
        guestCount,
        policyAcknowledged: true as const,
        customer: { name: 'Integration Customer', email: `customer-${idempotencyKey}@example.com` },
        idempotencyKey
      },
      offering,
      departure
    }
  }

  it('creates a package hold and reduces remaining capacity', async () => {
    const { createCheckout } = await import('@/lib/server/services/checkout')
    const { evaluateAvailability } = await import('@/lib/server/services/availability')
    const { input, offering, departure } = await createPackageInput(2)

    const result = await createCheckout(input)
    expect(result.reservationId).toBeTruthy()

    const availability = await evaluateAvailability({ offeringId: offering.id, departureId: departure.id, guestCount: 1 })
    expect(availability.remainingCapacity).toBe(departure.capacity - 2)
  })

  it('creates a rental hold that blocks overlapping dates but allows back-to-back stays', async () => {
    const { createCheckout } = await import('@/lib/server/services/checkout')
    const { evaluateAvailability } = await import('@/lib/server/services/availability')
    const { rentalOfferings } = await import('@/lib/server/config/offerings')
    const rental = rentalOfferings()[0]
    if (!rental) throw new Error('Missing rental fixture')

    await createCheckout({
      offeringId: rental.id,
      departureId: null,
      startDate: '2027-03-12',
      endDate: '2027-03-15',
      guestCount: 4,
      policyAcknowledged: true,
      customer: { name: 'Integration Customer', email: 'rental@example.com' },
      idempotencyKey: crypto.randomUUID()
    })

    const overlap = await evaluateAvailability({ offeringId: rental.id, startDate: '2027-03-14', endDate: '2027-03-17', guestCount: 2 })
    expect(overlap.available).toBe(false)
    expect(overlap.reasons).toContain('overlapping_reservation')

    const backToBack = await evaluateAvailability({ offeringId: rental.id, startDate: '2027-03-15', endDate: '2027-03-18', guestCount: 2 })
    expect(backToBack.reasons).not.toContain('overlapping_reservation')
  })

  it('prevents two simultaneous checkout attempts from consuming final capacity', async () => {
    const { createCheckout } = await import('@/lib/server/services/checkout')
    const { reservations } = await import('@/lib/server/db/schema')
    const { input, offering, departure } = await createPackageInput(1)
    await db.insert(reservations).values(
      reservationInsertFixture({
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringType: 'package',
        departureId: departure.id,
        startDate: departure.startDate,
        endDate: departure.endDate,
        guestCount: departure.capacity - 1,
        amountTotalCents: 1000,
        timezone: offering.timezone
      })
    )

    const second = { ...input, customer: { ...input.customer, email: 'second@example.com' }, idempotencyKey: crypto.randomUUID() }
    const results = await Promise.allSettled([createCheckout(input), createCheckout(second)])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
  })

  it('does not create duplicate reservations for a duplicate client idempotency key', async () => {
    const { createCheckout } = await import('@/lib/server/services/checkout')
    const { reservations } = await import('@/lib/server/db/schema')
    const { input } = await createPackageInput(1)

    const first = await createCheckout(input)
    const second = await createCheckout(input)
    expect(second.reservationId).toBe(first.reservationId)
    const rows = await db.select().from(reservations)
    expect(rows).toHaveLength(1)
  })

  it('ignores expired holds in availability even before cleanup runs', async () => {
    const { evaluateAvailability } = await import('@/lib/server/services/availability')
    const { reservations } = await import('@/lib/server/db/schema')
    const { offering, departure } = await createPackageInput(1)
    await db.insert(reservations).values(
      reservationInsertFixture({
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringType: 'package',
        departureId: departure.id,
        startDate: departure.startDate,
        endDate: departure.endDate,
        guestCount: departure.capacity,
        status: 'held',
        holdExpiresAt: new Date(Date.now() - 1000),
        amountTotalCents: 1000,
        timezone: offering.timezone
      })
    )

    const availability = await evaluateAvailability({ offeringId: offering.id, departureId: departure.id, guestCount: 1 })
    expect(availability.available).toBe(true)
    expect(availability.remainingCapacity).toBe(departure.capacity)
  })
})
