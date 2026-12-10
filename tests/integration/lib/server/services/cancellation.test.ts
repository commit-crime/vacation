import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, reservationInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

const stripeMocks = vi.hoisted(() => ({
  createRefund: vi.fn()
}))

const emailMocks = vi.hoisted(() => ({
  sendBookingConfirmationEmails: vi.fn(),
  sendCancellationEmails: vi.fn(),
  sendRefundFailureAlert: vi.fn(),
  sendPaymentExceptionAlert: vi.fn(),
  sendStaffAlert: vi.fn(),
  sendInquiryEmail: vi.fn()
}))

vi.mock('@/lib/server/services/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/services/stripe')>()
  return { ...actual, createRefund: stripeMocks.createRefund }
})

vi.mock('@/lib/server/services/email', () => emailMocks)

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('cancellation integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.clearAllMocks()
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64')
  })

  async function insertConfirmedPackage(options: { nonRefundable?: boolean } = {}) {
    const { packageOfferings } = await import('@/lib/server/config/offerings')
    const offering = options.nonRefundable
      ? packageOfferings().find((candidate) => candidate.cancellationPolicy.mode === 'non_refundable')
      : packageOfferings()[0]
    const departure = offering?.departures[0]
    if (!offering || !departure) throw new Error('Missing package fixture')
    const { generateCancellationToken, hashCancellationToken, encryptCancellationToken } = await import('@/lib/server/services/tokens')
    const { reservations } = await import('@/lib/server/db/schema')
    const rawToken = generateCancellationToken()
    const rows = await db
      .insert(reservations)
      .values({
        ...reservationInsertFixture({
          offeringId: offering.id,
          offeringTitle: offering.title,
          offeringType: 'package',
          departureId: departure.id,
          startDate: departure.startDate,
          endDate: departure.endDate,
          guestCount: 2,
          amountTotalCents: departure.pricePerPersonCents * 2,
          timezone: offering.timezone,
          stripePaymentIntentId: `pi_${crypto.randomUUID()}`,
          cancellationTokenHash: hashCancellationToken(rawToken),
          cancellationTokenCiphertext: encryptCancellationToken(rawToken),
          cancellationPolicySnapshot: offering.cancellationPolicy
        }),
        confirmedAt: new Date()
      })
      .returning()
    const reservation = rows[0]
    if (!reservation) throw new Error('Expected confirmed reservation fixture')
    return { reservation, rawToken, offering, departure }
  }

  it('cancels a refundable booking exactly once and creates one Stripe refund', async () => {
    const { confirmCancellation } = await import('@/lib/server/services/cancellation')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation, rawToken } = await insertConfirmedPackage()
    stripeMocks.createRefund.mockResolvedValue({ id: 're_cancel_success', status: 'succeeded', amount: reservation.amountTotalCents })

    const result = await confirmCancellation({ reservationId: reservation.id, token: rawToken })
    expect(result.status).toBe('cancelled_refunded')
    expect(result.outcome.refundCents).toBe(reservation.amountTotalCents)
    expect(stripeMocks.createRefund).toHaveBeenCalledTimes(1)
    expect(emailMocks.sendCancellationEmails).toHaveBeenCalledTimes(1)

    const duplicate = await confirmCancellation({ reservationId: reservation.id, token: rawToken })
    expect(duplicate.alreadyCancelled).toBe(true)
    expect(stripeMocks.createRefund).toHaveBeenCalledTimes(1)

    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_refunded')
    expect(rows[0]?.amountRefundedCents).toBe(reservation.amountTotalCents)
  })

  it('transitions refund creation failure to the explicit failure state and alerts staff', async () => {
    const { confirmCancellation } = await import('@/lib/server/services/cancellation')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation, rawToken } = await insertConfirmedPackage()
    stripeMocks.createRefund.mockRejectedValue(new Error('stripe unavailable'))

    const result = await confirmCancellation({ reservationId: reservation.id, token: rawToken })
    expect(result.status).toBe('cancelled_refund_failed')
    expect(emailMocks.sendRefundFailureAlert).toHaveBeenCalledTimes(1)
    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_refund_failed')
  })

  it('cancels a non-refundable booking without creating a refund', async () => {
    const { confirmCancellation } = await import('@/lib/server/services/cancellation')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation, rawToken } = await insertConfirmedPackage({ nonRefundable: true })

    const result = await confirmCancellation({ reservationId: reservation.id, token: rawToken })
    expect(result.status).toBe('cancelled_no_refund')
    expect(stripeMocks.createRefund).not.toHaveBeenCalled()
    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_no_refund')
  })

  it('treats cancellation after the cutoff as non-refundable and releases package inventory', async () => {
    const { confirmCancellation } = await import('@/lib/server/services/cancellation')
    const { evaluateAvailability } = await import('@/lib/server/services/availability')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation, rawToken, offering, departure } = await insertConfirmedPackage()
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const later = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    await db.update(reservations).set({ startDate: soon, endDate: later, guestCount: departure.capacity }).where(eq(reservations.id, reservation.id))

    const before = await evaluateAvailability({ offeringId: offering.id, departureId: departure.id, guestCount: 1 })
    expect(before.available).toBe(false)
    const result = await confirmCancellation({ reservationId: reservation.id, token: rawToken })
    expect(result.status).toBe('cancelled_no_refund')
    expect(stripeMocks.createRefund).not.toHaveBeenCalled()
    const after = await evaluateAvailability({ offeringId: offering.id, departureId: departure.id, guestCount: 1 })
    expect(after.available).toBe(true)
    expect(after.remainingCapacity).toBe(departure.capacity)
  })

  it('rejects tampered cancellation tokens generically', async () => {
    const { confirmCancellation } = await import('@/lib/server/services/cancellation')
    const { reservation } = await insertConfirmedPackage()
    await expect(confirmCancellation({ reservationId: reservation.id, token: `${crypto.randomUUID()}${crypto.randomUUID()}` })).rejects.toMatchObject({
      code: 'invalid_cancellation_link'
    })
  })
})
