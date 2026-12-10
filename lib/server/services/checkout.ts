import 'server-only'

import { and, eq, gt } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { reservations, type Reservation } from '@/lib/server/db/schema'
import { getOfferingById } from '@/lib/server/config/offerings'
import { evaluateAvailability, inventoryKeyForSelection } from '@/lib/server/services/availability'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { acquireInventoryLock } from '@/lib/server/services/inventory-lock'
import { calculatePackagePrice, calculateRentalPrice } from '@/lib/server/services/pricing'
import { checkoutExpiryTimes, createCheckoutSession, expireCheckoutSession, retrieveCheckoutSession } from '@/lib/server/services/stripe'
import { ServiceError } from '@/lib/server/services/http'
import type { CheckoutRequestInput } from '@/lib/shared/schemas/checkout'
import type { PriceBreakdown } from '@/lib/shared/types/booking'
import type { OfferingConfig, PackageDepartureConfig } from '@/lib/shared/types/offerings'

type NormalizedSelection = {
  offering: OfferingConfig
  departure: PackageDepartureConfig | null
  startDate: string
  endDate: string
  guestCount: number
  pricing: PriceBreakdown
}

export function normalizeCheckoutSelection(input: CheckoutRequestInput): NormalizedSelection {
  const offering = getOfferingById(input.offeringId)
  if (!offering) throw new ServiceError(404, 'offering_not_found', 'This offering is no longer available.')

  if (offering.type === 'package') {
    if (!input.departureId) throw new ServiceError(400, 'validation_error', 'Select a package departure before checkout.')
    const departure = offering.departures.find((candidate) => candidate.id === input.departureId)
    if (!departure || !departure.active) throw new ServiceError(400, 'validation_error', 'The selected departure is not available.')
    if (input.guestCount < offering.minGuests || input.guestCount > offering.maxGuests) {
      throw new ServiceError(400, 'validation_error', `Guest count must be between ${offering.minGuests} and ${offering.maxGuests}.`)
    }
    return {
      offering,
      departure,
      startDate: departure.startDate,
      endDate: departure.endDate,
      guestCount: input.guestCount,
      pricing: calculatePackagePrice(departure, input.guestCount)
    }
  }

  if (input.departureId) throw new ServiceError(400, 'validation_error', 'Rental checkout must not include a package departure.')
  if (!input.startDate || !input.endDate) throw new ServiceError(400, 'validation_error', 'Select check-in and check-out dates.')
  if (input.guestCount < 1 || input.guestCount > offering.maxGuests) {
    throw new ServiceError(400, 'validation_error', `Guest count must be between 1 and ${offering.maxGuests}.`)
  }
  return {
    offering,
    departure: null,
    startDate: input.startDate,
    endDate: input.endDate,
    guestCount: input.guestCount,
    pricing: calculateRentalPrice(offering, input.startDate, input.endDate)
  }
}

function sameCheckoutPayload(existing: Reservation, input: CheckoutRequestInput, selection: NormalizedSelection) {
  return (
    existing.offeringId === input.offeringId &&
    (existing.departureId ?? null) === (selection.departure?.id ?? null) &&
    existing.startDate === selection.startDate &&
    existing.endDate === selection.endDate &&
    existing.guestCount === input.guestCount &&
    existing.customerName === input.customer.name &&
    existing.customerEmail.toLowerCase() === input.customer.email.toLowerCase() &&
    (existing.customerPhone ?? undefined) === (input.customer.phone || undefined)
  )
}

async function existingCheckoutResult(existing: Reservation, input: CheckoutRequestInput, selection: NormalizedSelection) {
  if (!sameCheckoutPayload(existing, input, selection)) {
    throw new ServiceError(409, 'idempotency_conflict', 'This submission key was already used with different checkout details.')
  }
  if (!existing.stripeCheckoutSessionId || existing.status !== 'held') {
    throw new ServiceError(409, 'idempotency_in_progress', 'This checkout request was already received. Start again with a fresh submission if needed.')
  }

  const session = await retrieveCheckoutSession(existing.stripeCheckoutSessionId)
  if (session.status === 'open' && session.url) {
    return {
      checkoutUrl: session.url,
      reservationId: existing.id,
      expiresAt: existing.holdExpiresAt?.toISOString() ?? new Date(session.expires_at * 1000).toISOString()
    }
  }
  throw new ServiceError(409, 'checkout_no_longer_open', 'The original checkout session is no longer open. Start checkout again.')
}

async function findExistingByIdempotencyKey(idempotencyKey: string) {
  const rows = await getDb().select().from(reservations).where(eq(reservations.idempotencyKey, idempotencyKey)).limit(1)
  return rows[0] ?? null
}

async function compensateFailedCheckout(reservationId: string, reason: string) {
  try {
    await getDb()
      .update(reservations)
      .set({ status: 'expired', updatedAt: new Date() })
      .where(and(eq(reservations.id, reservationId), eq(reservations.status, 'held')))
    await recordAuditEvent(getDb(), {
      reservationId,
      eventType: 'checkout_creation_compensated',
      metadata: { reason }
    })
  } catch (error) {
    console.error('checkout_compensation_failed', {
      reservationId,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }
}

export async function createCheckout(input: CheckoutRequestInput) {
  const selection = normalizeCheckoutSelection(input)
  const existing = await findExistingByIdempotencyKey(input.idempotencyKey)
  if (existing) return existingCheckoutResult(existing, input, selection)

  const { checkoutExpiresAt, holdExpiresAt } = checkoutExpiryTimes()
  const availabilityInput = {
    offeringId: selection.offering.id,
    departureId: selection.departure?.id ?? null,
    startDate: selection.startDate,
    endDate: selection.endDate,
    guestCount: selection.guestCount
  }

  const initialAvailability = await evaluateAvailability(availabilityInput)
  if (!initialAvailability.available) {
    throw new ServiceError(409, 'inventory_unavailable', 'The selected trip or dates are no longer available.', { reasons: initialAvailability.reasons })
  }

  const inventoryKey = inventoryKeyForSelection(selection.offering, selection.departure)
  const inserted = await getDb().transaction(async (tx) => {
    await acquireInventoryLock(tx, inventoryKey)
    const authoritativeAvailability = await evaluateAvailability(availabilityInput, { db: tx })
    if (!authoritativeAvailability.available) {
      throw new ServiceError(409, 'inventory_unavailable', 'The selected trip or dates are no longer available.', {
        reasons: authoritativeAvailability.reasons
      })
    }

    const rows = await tx
      .insert(reservations)
      .values({
        offeringId: selection.offering.id,
        offeringTitle: selection.offering.title,
        destination: selection.offering.destination,
        offeringType: selection.offering.type,
        departureId: selection.departure?.id ?? null,
        startDate: selection.startDate,
        endDate: selection.endDate,
        guestCount: selection.guestCount,
        status: 'held',
        holdExpiresAt,
        customerName: input.customer.name,
        customerEmail: input.customer.email.toLowerCase(),
        customerPhone: input.customer.phone || null,
        amountTotalCents: selection.pricing.totalCents,
        priceSnapshot: selection.pricing,
        amountRefundedCents: 0,
        currency: 'usd',
        cancellationPolicySnapshot: selection.offering.cancellationPolicy,
        policyAcknowledgedAt: new Date(),
        timezone: selection.offering.timezone,
        idempotencyKey: input.idempotencyKey
      })
      .onConflictDoNothing({ target: reservations.idempotencyKey })
      .returning()

    const reservation = rows[0]
    if (!reservation) return null
    await recordAuditEvent(tx, {
      reservationId: reservation.id,
      eventType: 'reservation_hold_created',
      metadata: { offeringId: selection.offering.id, inventoryKey }
    })
    return reservation
  })

  if (!inserted) {
    const conflict = await findExistingByIdempotencyKey(input.idempotencyKey)
    if (conflict) return existingCheckoutResult(conflict, input, selection)
    throw new ServiceError(409, 'idempotency_conflict', 'This checkout request conflicts with an existing submission.')
  }

  let session
  try {
    session = await createCheckoutSession({
      reservation: inserted,
      pricing: selection.pricing,
      checkoutExpiresAt,
      idempotencyKey: `checkout-${input.idempotencyKey}`
    })
  } catch (error) {
    await compensateFailedCheckout(inserted.id, 'stripe_session_creation_failed')
    console.error('stripe_checkout_session_creation_failed', {
      reservationId: inserted.id,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
    throw new ServiceError(500, 'payment_startup_failed', 'Payment could not be started. Please try again.')
  }

  try {
    await getDb()
      .update(reservations)
      .set({ stripeCheckoutSessionId: session.id, updatedAt: new Date() })
      .where(eq(reservations.id, inserted.id))
  } catch {
    try {
      await expireCheckoutSession(session.id)
    } catch (expireError) {
      console.error('stripe_checkout_session_expire_after_link_failure_failed', {
        reservationId: inserted.id,
        errorType: expireError instanceof Error ? expireError.name : 'unknown'
      })
    }
    await compensateFailedCheckout(inserted.id, 'stripe_session_link_failed')
    throw new ServiceError(500, 'payment_startup_failed', 'Payment could not be started. Please try again.')
  }

  if (!session.url) {
    await compensateFailedCheckout(inserted.id, 'stripe_session_missing_url')
    throw new ServiceError(500, 'payment_startup_failed', 'Payment could not be started. Please try again.')
  }

  return { checkoutUrl: session.url, reservationId: inserted.id, expiresAt: holdExpiresAt.toISOString() }
}

export async function countActiveHoldsForSessionCleanup() {
  const rows = await getDb()
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(eq(reservations.status, 'held'), gt(reservations.holdExpiresAt, new Date())))
    .limit(1)
  return rows.length
}
