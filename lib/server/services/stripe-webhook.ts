import 'server-only'

import { and, eq, inArray, or } from 'drizzle-orm'
import type Stripe from 'stripe'
import { getOfferingById } from '@/lib/server/config/offerings'
import { getDb } from '@/lib/server/db/client'
import { processedStripeEvents, reservations, type Reservation } from '@/lib/server/db/schema'
import { evaluateAvailability, inventoryKeyForSelection } from '@/lib/server/services/availability'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { acquireInventoryLock } from '@/lib/server/services/inventory-lock'
import { createRefund, retrieveCheckoutSession } from '@/lib/server/services/stripe'
import { encryptCancellationToken, generateCancellationToken, hashCancellationToken } from '@/lib/server/services/tokens'

function expandableId(value: string | { id: string } | null | undefined) {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

async function findReservationBySession(session: Stripe.Checkout.Session) {
  const metadataReservationId = session.metadata?.reservationId
  const conditions = [eq(reservations.stripeCheckoutSessionId, session.id)]
  if (metadataReservationId) conditions.push(eq(reservations.id, metadataReservationId))
  const rows = await getDb().select().from(reservations).where(or(...conditions)).limit(1)
  return rows[0] ?? null
}

async function totalSucceededRefunds(paymentIntentId: string) {
  const stripe = (await import('@/lib/server/services/stripe')).getStripe()
  const refunds = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 })
  return refunds.data.filter((refund) => refund.status === 'succeeded').reduce((sum, refund) => sum + refund.amount, 0)
}

async function initiateExceptionRefund(reservation: Reservation, reason: string) {
  let status: Reservation['status'] = 'cancelled_refund_failed'
  let stripeRefundId = reservation.stripeRefundId
  let amountRefundedCents = reservation.amountRefundedCents
  let refundFailure = false

  if (!reservation.stripePaymentIntentId) {
    refundFailure = true
  } else if (!stripeRefundId) {
    try {
      const refund = await createRefund({
        paymentIntentId: reservation.stripePaymentIntentId,
        amountCents: reservation.amountTotalCents,
        reservationId: reservation.id
      })
      stripeRefundId = refund.id
      status = refund.status === 'succeeded' ? 'cancelled_refunded' : refund.status === 'failed' || refund.status === 'canceled' ? 'cancelled_refund_failed' : 'cancelled_refund_pending'
      if (refund.status === 'succeeded') amountRefundedCents += refund.amount
    } catch (error) {
      refundFailure = true
      await recordAuditEvent(getDb(), {
        reservationId: reservation.id,
        eventType: 'payment_exception_refund_failed',
        metadata: { errorType: error instanceof Error ? error.name : 'unknown' }
      })
    }
  } else {
    status = 'cancelled_refund_pending'
  }

  const updated = await getDb()
    .update(reservations)
    .set({ status, stripeRefundId, amountRefundedCents, cancelledAt: new Date(), updatedAt: new Date() })
    .where(eq(reservations.id, reservation.id))
  void updated

  await recordAuditEvent(getDb(), {
    reservationId: reservation.id,
    eventType: 'payment_fulfillment_exception',
    metadata: { reason, refundFailure }
  })

  const { sendPaymentExceptionAlert } = await import('@/lib/server/services/email')
  await sendPaymentExceptionAlert(
    reservation.id,
    `${reason} A full refund ${refundFailure ? 'could not be initiated automatically and requires immediate review.' : 'was initiated or already exists.'}`
  )
}

async function handlePaymentException(reservation: Reservation, reason: string) {
  try {
    await initiateExceptionRefund(reservation, reason)
  } catch (error) {
    console.error('payment_exception_handling_failed', {
      reservationId: reservation.id,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }
}

function paymentIntentIdFromSession(session: Stripe.Checkout.Session) {
  return expandableId(session.payment_intent as string | { id: string } | null)
}

function chargeIdFromSession(session: Stripe.Checkout.Session) {
  const paymentIntent = session.payment_intent
  if (!paymentIntent || typeof paymentIntent === 'string') return null
  return expandableId((paymentIntent as Stripe.PaymentIntent).latest_charge)
}

async function confirmPaidCheckoutSession(session: Stripe.Checkout.Session) {
  const reservation = await findReservationBySession(session)
  if (!reservation) {
    console.error('stripe_checkout_session_unknown_reservation', { stripeSessionId: session.id })
    return null
  }

  const paymentIntentId = paymentIntentIdFromSession(session)
  const chargeId = chargeIdFromSession(session)
  let workingReservation = reservation
  if ((paymentIntentId && paymentIntentId !== reservation.stripePaymentIntentId) || (chargeId && chargeId !== reservation.stripeChargeId)) {
    await getDb()
      .update(reservations)
      .set({
        stripePaymentIntentId: paymentIntentId ?? reservation.stripePaymentIntentId,
        stripeChargeId: chargeId ?? reservation.stripeChargeId,
        updatedAt: new Date()
      })
      .where(eq(reservations.id, reservation.id))
    workingReservation = {
      ...reservation,
      stripePaymentIntentId: paymentIntentId ?? reservation.stripePaymentIntentId,
      stripeChargeId: chargeId ?? reservation.stripeChargeId
    }
  }

  if (workingReservation.status === 'confirmed') return workingReservation.id

  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    await recordAuditEvent(getDb(), {
      reservationId: workingReservation.id,
      eventType: 'checkout_completion_without_payment',
      metadata: { paymentStatus: session.payment_status, stripeSessionId: session.id }
    })
    return workingReservation.id
  }

  const amountMatches = session.amount_total === workingReservation.amountTotalCents && session.currency === workingReservation.currency
  if (!amountMatches) {
    await handlePaymentException(
      workingReservation,
      `Stripe amount or currency mismatch. Expected ${workingReservation.amountTotalCents} ${workingReservation.currency}; Stripe reported ${session.amount_total ?? 'unknown'} ${session.currency ?? 'unknown'}.`
    )
    return workingReservation.id
  }

  if (workingReservation.status !== 'held' && workingReservation.status !== 'expired') {
    await handlePaymentException(workingReservation, `Payment completed while reservation was in non-confirmable status ${workingReservation.status}.`)
    return workingReservation.id
  }

  const offering = getOfferingById(workingReservation.offeringId)
  if (!offering) {
    await handlePaymentException(workingReservation, 'Offering configuration is inactive or missing.')
    return workingReservation.id
  }
  const departure = offering.type === 'package' ? offering.departures.find((candidate) => candidate.id === workingReservation.departureId) : null
  const inventoryKey = inventoryKeyForSelection(offering, departure ?? null)
  const rawToken = generateCancellationToken()

  const confirmation = await getDb().transaction(async (tx) => {
    await acquireInventoryLock(tx, inventoryKey)
    const availability = await evaluateAvailability(
      {
        offeringId: workingReservation.offeringId,
        departureId: workingReservation.departureId,
        startDate: workingReservation.startDate,
        endDate: workingReservation.endDate,
        guestCount: workingReservation.guestCount
      },
      { db: tx, excludeReservationId: workingReservation.id }
    )

    if (!availability.available) return { confirmed: false as const, reasons: availability.reasons }

    const rows = await tx
      .update(reservations)
      .set({
        status: 'confirmed',
        confirmedAt: new Date(),
        updatedAt: new Date(),
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: chargeId,
        cancellationTokenHash: hashCancellationToken(rawToken),
        cancellationTokenCiphertext: encryptCancellationToken(rawToken)
      })
      .where(and(eq(reservations.id, workingReservation.id), inArray(reservations.status, ['held', 'expired'])))
      .returning({ id: reservations.id })

    if (!rows[0]) return { confirmed: true as const, duplicate: true as const }
    await recordAuditEvent(tx, {
      reservationId: workingReservation.id,
      eventType: 'reservation_confirmed',
      metadata: {
        stripeSessionId: session.id,
        paymentIntentId,
        amountTotalCents: workingReservation.amountTotalCents,
        lateWebhookPath: workingReservation.status === 'expired'
      }
    })
    return { confirmed: true as const, duplicate: false as const }
  })

  if (!confirmation.confirmed) {
    await handlePaymentException(workingReservation, `Payment succeeded but inventory could not safely accommodate the booking: ${confirmation.reasons.join(', ')}.`)
    return workingReservation.id
  }

  if (!confirmation.duplicate) {
    try {
      const { sendBookingConfirmationEmails } = await import('@/lib/server/services/email')
      await sendBookingConfirmationEmails(workingReservation.id, rawToken)
    } catch (error) {
      console.error('booking_confirmation_email_workflow_failed', {
        reservationId: workingReservation.id,
        errorType: error instanceof Error ? error.name : 'unknown'
      })
    }
  }

  return workingReservation.id
}

async function handleCheckoutSessionCompleted(event: Stripe.Event) {
  const eventSession = event.data.object as Stripe.Checkout.Session
  const session = await retrieveCheckoutSession(eventSession.id)
  return confirmPaidCheckoutSession(session)
}

async function handleCheckoutSessionExpired(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session
  const rows = await getDb().select().from(reservations).where(eq(reservations.stripeCheckoutSessionId, session.id)).limit(1)
  const reservation = rows[0]
  if (!reservation) return null
  const updated = await getDb()
    .update(reservations)
    .set({ status: 'expired', updatedAt: new Date() })
    .where(and(eq(reservations.id, reservation.id), eq(reservations.status, 'held')))
    .returning({ id: reservations.id })
  if (updated[0]) {
    await recordAuditEvent(getDb(), {
      reservationId: reservation.id,
      eventType: 'checkout_session_expired',
      metadata: { stripeSessionId: session.id }
    })
  }
  return reservation.id
}

async function findReservationForRefund(refund: Stripe.Refund) {
  const paymentIntentId = expandableId(refund.payment_intent)
  const chargeId = expandableId(refund.charge)
  const conditions = [eq(reservations.stripeRefundId, refund.id)]
  if (paymentIntentId) conditions.push(eq(reservations.stripePaymentIntentId, paymentIntentId))
  if (chargeId) conditions.push(eq(reservations.stripeChargeId, chargeId))
  const rows = await getDb().select().from(reservations).where(or(...conditions)).limit(1)
  return rows[0] ?? null
}

async function handleRefundEvent(event: Stripe.Event) {
  const refund = event.data.object as Stripe.Refund
  const reservation = await findReservationForRefund(refund)
  if (!reservation) return null

  const paymentIntentId = expandableId(refund.payment_intent) ?? reservation.stripePaymentIntentId
  const succeededTotal = paymentIntentId ? await totalSucceededRefunds(paymentIntentId) : reservation.amountRefundedCents
  const fullyRefunded = succeededTotal >= reservation.amountTotalCents
  let nextStatus = reservation.status
  if (refund.status === 'succeeded' && fullyRefunded && (reservation.status === 'cancelled_refund_pending' || reservation.status === 'confirmed')) {
    nextStatus = 'cancelled_refunded'
  } else if ((refund.status === 'failed' || refund.status === 'canceled') && reservation.status === 'cancelled_refund_pending') {
    nextStatus = 'cancelled_refund_failed'
  }

  await getDb()
    .update(reservations)
    .set({
      stripeRefundId: reservation.stripeRefundId ?? refund.id,
      amountRefundedCents: succeededTotal,
      status: nextStatus,
      updatedAt: new Date()
    })
    .where(eq(reservations.id, reservation.id))

  await recordAuditEvent(getDb(), {
    reservationId: reservation.id,
    eventType: `stripe_${event.type.replaceAll('.', '_')}`,
    metadata: { refundId: refund.id, refundStatus: refund.status, amountCents: refund.amount }
  })

  if (nextStatus === 'cancelled_refund_failed' && reservation.status !== 'cancelled_refund_failed') {
    const { sendRefundFailureAlert } = await import('@/lib/server/services/email')
    await sendRefundFailureAlert(reservation.id, `Stripe refund ${refund.id} has status ${refund.status}.`)
  }
  return reservation.id
}

async function findReservationForCharge(charge: Stripe.Charge) {
  const paymentIntentId = expandableId(charge.payment_intent)
  const conditions = [eq(reservations.stripeChargeId, charge.id)]
  if (paymentIntentId) conditions.push(eq(reservations.stripePaymentIntentId, paymentIntentId))
  const rows = await getDb().select().from(reservations).where(or(...conditions)).limit(1)
  return rows[0] ?? null
}

async function handleChargeRefunded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge
  const reservation = await findReservationForCharge(charge)
  if (!reservation) return null

  const fullyRefunded = charge.amount_refunded >= reservation.amountTotalCents
  const partiallyRefunded = charge.amount_refunded > 0 && !fullyRefunded
  let nextStatus = reservation.status
  if (fullyRefunded && (reservation.status === 'confirmed' || reservation.status === 'cancelled_refund_pending')) {
    nextStatus = 'cancelled_refunded'
  }

  await getDb()
    .update(reservations)
    .set({
      stripeChargeId: reservation.stripeChargeId ?? charge.id,
      amountRefundedCents: charge.amount_refunded,
      status: nextStatus,
      updatedAt: new Date()
    })
    .where(eq(reservations.id, reservation.id))

  await recordAuditEvent(getDb(), {
    reservationId: reservation.id,
    eventType: 'stripe_charge_refunded',
    metadata: { chargeId: charge.id, amountRefundedCents: charge.amount_refunded, fullyRefunded }
  })

  if (partiallyRefunded && reservation.status === 'confirmed') {
    const { sendStaffAlert } = await import('@/lib/server/services/email')
    await sendStaffAlert('Partial refund requires review', `Reservation ${reservation.id} remains active because partial-refund semantics require staff review.`)
  }
  return reservation.id
}

async function handleAsyncPaymentFailed(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session
  const rows = await getDb().select().from(reservations).where(eq(reservations.stripeCheckoutSessionId, session.id)).limit(1)
  const reservation = rows[0]
  if (!reservation) return null
  await getDb()
    .update(reservations)
    .set({ status: 'expired', updatedAt: new Date() })
    .where(and(eq(reservations.id, reservation.id), eq(reservations.status, 'held')))
  await recordAuditEvent(getDb(), {
    reservationId: reservation.id,
    eventType: 'checkout_async_payment_failed',
    metadata: { stripeSessionId: session.id }
  })
  return reservation.id
}

async function handleStripeEvent(event: Stripe.Event) {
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
    case 'refund.failed':
      return handleRefundEvent(event)
    case 'charge.refunded':
      return handleChargeRefunded(event)
    default:
      return null
  }
}

export async function processStripeEvent(event: Stripe.Event) {
  const claimed = await getDb()
    .insert(processedStripeEvents)
    .values({ stripeEventId: event.id, eventType: event.type, processedAt: new Date() })
    .onConflictDoNothing()
    .returning({ stripeEventId: processedStripeEvents.stripeEventId })

  if (!claimed[0]) return { duplicate: true as const }

  try {
    const reservationId = await handleStripeEvent(event)
    if (reservationId) {
      await getDb().update(processedStripeEvents).set({ reservationId }).where(eq(processedStripeEvents.stripeEventId, event.id))
    }
    return { duplicate: false as const, reservationId }
  } catch (error) {
    await getDb().delete(processedStripeEvents).where(eq(processedStripeEvents.stripeEventId, event.id))
    throw error
  }
}
