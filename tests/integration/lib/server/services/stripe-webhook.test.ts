import type Stripe from 'stripe'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, reservationInsertFixture, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

const stripeMocks = vi.hoisted(() => ({
  createCheckoutSession: vi.fn(),
  retrieveCheckoutSession: vi.fn(),
  expireCheckoutSession: vi.fn(),
  createRefund: vi.fn(),
  listRefunds: vi.fn()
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
  return {
    ...actual,
    getStripe: () => ({ refunds: { list: stripeMocks.listRefunds } }),
    createCheckoutSession: stripeMocks.createCheckoutSession,
    retrieveCheckoutSession: stripeMocks.retrieveCheckoutSession,
    expireCheckoutSession: stripeMocks.expireCheckoutSession,
    createRefund: stripeMocks.createRefund
  }
  it('reconciles a full successful Stripe refund into the terminal refunded state', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { packageOfferings } = await import('@/lib/server/config/offerings')
    const offering = packageOfferings()[0]
    const departure = offering?.departures[0]
    if (!offering || !departure) throw new Error('Missing package fixture')
    const inserted = await db.insert(reservations).values({
      ...reservationInsertFixture({
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringType: 'package',
        departureId: departure.id,
        startDate: departure.startDate,
        endDate: departure.endDate,
        guestCount: 1,
        status: 'cancelled_refund_pending',
        amountTotalCents: 180000,
        stripePaymentIntentId: 'pi_manual_refund',
        timezone: offering.timezone,
        cancellationPolicySnapshot: offering.cancellationPolicy
      }),
      cancelledAt: new Date()
    }).returning()
    const reservation = inserted[0]
    if (!reservation) throw new Error('Expected refund-pending fixture')
    stripeMocks.listRefunds.mockResolvedValue({ data: [{ id: 're_full', amount: 180000, status: 'succeeded' }] })

    await processStripeEvent(stripeEvent('evt_refund_updated', 'refund.updated', {
      id: 're_full',
      object: 'refund',
      amount: 180000,
      status: 'succeeded',
      payment_intent: 'pi_manual_refund'
    }))

    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_refunded')
    expect(rows[0]?.amountRefundedCents).toBe(180000)
    expect(rows[0]?.stripeRefundId).toBe('re_full')
  })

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
  } as Stripe.Event
}

describe.skipIf(!integrationTestsEnabled)('stripe webhook integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.clearAllMocks()
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64')
    stripeMocks.createCheckoutSession.mockImplementation(async (input: { reservation: { id: string } }) => ({
      id: `cs_test_${input.reservation.id}`,
      url: `https://checkout.stripe.test/${input.reservation.id}`
    }))
    stripeMocks.listRefunds.mockResolvedValue({ data: [] })
  })

  async function createHeldPackageCheckout(guestCount = 1) {
    const { createCheckout } = await import('@/lib/server/services/checkout')
    const { packageOfferings } = await import('@/lib/server/config/offerings')
    const offering = packageOfferings()[0]
    const departure = offering?.departures[0]
    if (!offering || !departure) throw new Error('Missing package fixture')
    const result = await createCheckout({
      offeringId: offering.id,
      departureId: departure.id,
      startDate: null,
      endDate: null,
      guestCount,
      policyAcknowledged: true,
      customer: { name: 'Webhook Customer', email: `webhook-${crypto.randomUUID()}@example.com` },
      idempotencyKey: crypto.randomUUID()
    })
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const rows = await db.select().from(reservations).where(eq(reservations.id, result.reservationId)).limit(1)
    const reservation = rows[0]
    if (!reservation) throw new Error('Expected inserted reservation')
    return { reservation, offering, departure }
  }

  function paidSessionFor(reservation: { id: string; stripeCheckoutSessionId: string | null; amountTotalCents: number; currency: string }) {
    if (!reservation.stripeCheckoutSessionId) throw new Error('Reservation is missing checkout session id')
    return {
      id: reservation.stripeCheckoutSessionId,
      object: 'checkout.session',
      payment_status: 'paid',
      amount_total: reservation.amountTotalCents,
      currency: reservation.currency,
      metadata: { reservationId: reservation.id },
      payment_intent: { id: `pi_${reservation.id}`, latest_charge: { id: `ch_${reservation.id}` } }
    }
  }

  it('confirms payment once even when Stripe delivers duplicate webhook events', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation } = await createHeldPackageCheckout(2)
    const session = paidSessionFor(reservation)
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    const firstEvent = stripeEvent('evt_duplicate_1', 'checkout.session.completed', { id: session.id })
    await processStripeEvent(firstEvent)
    let rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('confirmed')
    expect(rows[0]?.cancellationTokenHash).toBeTruthy()
    expect(rows[0]?.stripePaymentIntentId).toBe(`pi_${reservation.id}`)
    expect(emailMocks.sendBookingConfirmationEmails).toHaveBeenCalledTimes(1)

    await processStripeEvent(firstEvent)
    await processStripeEvent(stripeEvent('evt_duplicate_2', 'checkout.session.completed', { id: session.id }))
    rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('confirmed')
    expect(emailMocks.sendBookingConfirmationEmails).toHaveBeenCalledTimes(1)
  })

  it('expires an unpaid hold when checkout.session.expired arrives', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation } = await createHeldPackageCheckout(1)
    if (!reservation.stripeCheckoutSessionId) throw new Error('Missing session id')

    await processStripeEvent(stripeEvent('evt_expired_1', 'checkout.session.expired', { id: reservation.stripeCheckoutSessionId }))
    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('expired')
  })

  it('confirms a late paid webhook after expiration when inventory is still safe', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation } = await createHeldPackageCheckout(1)
    await db.update(reservations).set({ status: 'expired' }).where(eq(reservations.id, reservation.id))
    const session = paidSessionFor(reservation)
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)

    await processStripeEvent(stripeEvent('evt_late_success', 'checkout.session.completed', { id: session.id }))
    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('confirmed')
  })

  it('uses the payment-exception refund path when a late paid webhook cannot safely confirm inventory', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { reservation, offering, departure } = await createHeldPackageCheckout(1)
    await db.update(reservations).set({ status: 'expired' }).where(eq(reservations.id, reservation.id))
    await db.insert(reservations).values(
      reservationInsertFixture({
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringType: 'package',
        departureId: departure.id,
        startDate: departure.startDate,
        endDate: departure.endDate,
        guestCount: departure.capacity,
        amountTotalCents: 1000,
        timezone: offering.timezone
      })
    )
    const session = paidSessionFor(reservation)
    stripeMocks.retrieveCheckoutSession.mockResolvedValue(session)
    stripeMocks.createRefund.mockResolvedValue({ id: 're_exception', status: 'succeeded', amount: reservation.amountTotalCents })

    await processStripeEvent(stripeEvent('evt_late_exception', 'checkout.session.completed', { id: session.id }))
    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_refunded')
    expect(rows[0]?.cancellationTokenHash).toBeNull()
    expect(stripeMocks.createRefund).toHaveBeenCalledTimes(1)
    expect(emailMocks.sendPaymentExceptionAlert).toHaveBeenCalledTimes(1)
    expect(emailMocks.sendBookingConfirmationEmails).not.toHaveBeenCalled()
  })
  it('reconciles a full successful Stripe refund into the terminal refunded state', async () => {
    const { processStripeEvent } = await import('@/lib/server/services/stripe-webhook')
    const { reservations } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { packageOfferings } = await import('@/lib/server/config/offerings')
    const offering = packageOfferings()[0]
    const departure = offering?.departures[0]
    if (!offering || !departure) throw new Error('Missing package fixture')
    const inserted = await db.insert(reservations).values({
      ...reservationInsertFixture({
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringType: 'package',
        departureId: departure.id,
        startDate: departure.startDate,
        endDate: departure.endDate,
        guestCount: 1,
        status: 'cancelled_refund_pending',
        amountTotalCents: 180000,
        stripePaymentIntentId: 'pi_manual_refund',
        timezone: offering.timezone,
        cancellationPolicySnapshot: offering.cancellationPolicy
      }),
      cancelledAt: new Date()
    }).returning()
    const reservation = inserted[0]
    if (!reservation) throw new Error('Expected refund-pending fixture')
    stripeMocks.listRefunds.mockResolvedValue({ data: [{ id: 're_full', amount: 180000, status: 'succeeded' }] })

    await processStripeEvent(stripeEvent('evt_refund_updated', 'refund.updated', {
      id: 're_full',
      object: 'refund',
      amount: 180000,
      status: 'succeeded',
      payment_intent: 'pi_manual_refund'
    }))

    const rows = await db.select().from(reservations).where(eq(reservations.id, reservation.id)).limit(1)
    expect(rows[0]?.status).toBe('cancelled_refunded')
    expect(rows[0]?.amountRefundedCents).toBe(180000)
    expect(rows[0]?.stripeRefundId).toBe('re_full')
  })

})
