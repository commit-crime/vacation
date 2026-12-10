import 'server-only'

import { and, eq } from 'drizzle-orm'
import { DateTime } from 'luxon'
import { z } from 'zod'
import { getDb } from '@/lib/server/db/client'
import { reservations, type Reservation } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { ServiceError } from '@/lib/server/services/http'
import { createRefund } from '@/lib/server/services/stripe'
import { hashCancellationToken, verifyCancellationToken } from '@/lib/server/services/tokens'
import type { CancellationOutcome } from '@/lib/shared/types/booking'
import type { CancellationPolicyConfig } from '@/lib/shared/types/offerings'

const cancellationPolicySnapshotSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('full_before_cutoff'), cutoffDays: z.number().int().min(0) }),
  z.object({ mode: z.literal('non_refundable') })
])

export function parseCancellationPolicySnapshot(value: unknown): CancellationPolicyConfig {
  return cancellationPolicySnapshotSchema.parse(value)
}

export function cancellationDeadline(startDate: string, timezone: string, policy: CancellationPolicyConfig) {
  if (policy.mode !== 'full_before_cutoff') return null
  return DateTime.fromISO(startDate, { zone: timezone }).startOf('day').minus({ days: policy.cutoffDays })
}

export function calculateCancellationOutcome(input: {
  startDate: string
  timezone: string
  policy: CancellationPolicyConfig
  amountTotalCents: number
  amountAlreadyRefundedCents?: number
  now?: Date
}): CancellationOutcome {
  const alreadyRefunded = input.amountAlreadyRefundedCents ?? 0
  if (input.policy.mode === 'non_refundable') {
    return {
      eligibleNow: false,
      refundCents: 0,
      deadlineIso: null,
      message: 'This booking can be cancelled, but it is non-refundable under the policy in effect at purchase.'
    }
  }

  const deadline = cancellationDeadline(input.startDate, input.timezone, input.policy)
  if (!deadline) throw new Error('Unable to calculate cancellation deadline')
  const now = DateTime.fromJSDate(input.now ?? new Date(), { zone: 'utc' })
  const refundableNow = now < deadline
  const remainingRefundableCents = Math.max(0, input.amountTotalCents - alreadyRefunded)

  if (refundableNow && remainingRefundableCents > 0) {
    return {
      eligibleNow: true,
      refundCents: remainingRefundableCents,
      deadlineIso: deadline.toUTC().toISO(),
      message: `This booking is eligible for a full refund if cancelled before ${deadline.toFormat('MMM d, yyyy h:mm a ZZZZ')}.`
    }
  }

  return {
    eligibleNow: false,
    refundCents: 0,
    deadlineIso: deadline.toUTC().toISO(),
    message: 'The refund cutoff has passed. This booking can still be cancelled, but no refund will be issued.'
  }
}

function invalidCancellationCredentials() {
  return new ServiceError(403, 'invalid_cancellation_link', 'This cancellation link is invalid or no longer available.')
}

const missingReservationDummyHash = hashCancellationToken('intentionally-invalid-cancellation-token-comparison-input')

export async function validateCancellationCredentials(reservationId: string, token: string) {
  const rows = await getDb().select().from(reservations).where(eq(reservations.id, reservationId)).limit(1)
  const reservation = rows[0]
  const tokenHash = reservation?.cancellationTokenHash ?? missingReservationDummyHash
  const tokenValid = verifyCancellationToken(token, tokenHash)
  if (!reservation?.cancellationTokenHash || !tokenValid) throw invalidCancellationCredentials()
  return reservation
}

export function outcomeForReservation(reservation: Reservation, now = new Date()) {
  return calculateCancellationOutcome({
    startDate: reservation.startDate,
    timezone: reservation.timezone,
    policy: parseCancellationPolicySnapshot(reservation.cancellationPolicySnapshot),
    amountTotalCents: reservation.amountTotalCents,
    amountAlreadyRefundedCents: reservation.amountRefundedCents,
    now
  })
}

function displayedOutcomeForReservation(reservation: Reservation) {
  if (cancelledStatus(reservation.status)) {
    return calculateCancellationOutcome({
      startDate: reservation.startDate,
      timezone: reservation.timezone,
      policy: parseCancellationPolicySnapshot(reservation.cancellationPolicySnapshot),
      amountTotalCents: reservation.amountTotalCents,
      amountAlreadyRefundedCents: 0,
      now: reservation.cancelledAt ?? new Date()
    })
  }
  return outcomeForReservation(reservation)
}

export async function getCancellationSummary(reservationId: string, token: string) {
  const reservation = await validateCancellationCredentials(reservationId, token)
  return {
    valid: true as const,
    status: reservation.status,
    offeringTitle: reservation.offeringTitle,
    startDate: reservation.startDate,
    endDate: reservation.endDate,
    guestCount: reservation.guestCount,
    amountTotalCents: reservation.amountTotalCents,
    cancellationOutcome: displayedOutcomeForReservation(reservation)
  }
}

function cancelledStatus(status: Reservation['status']) {
  return status.startsWith('cancelled_')
}

async function sendCancellationNotificationsSafely(reservationId: string) {
  const { sendCancellationEmails } = await import('@/lib/server/services/email')
  try {
    await sendCancellationEmails(reservationId)
  } catch (error) {
    console.error('cancellation_email_delivery_failed', {
      reservationId,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }
}

async function alertRefundFailureSafely(reservationId: string, reason: string) {
  const { sendRefundFailureAlert } = await import('@/lib/server/services/email')
  try {
    await sendRefundFailureAlert(reservationId, reason)
  } catch (error) {
    console.error('refund_failure_alert_delivery_failed', {
      reservationId,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }
}

export async function confirmCancellation(input: { reservationId: string; token: string }) {
  const validated = await validateCancellationCredentials(input.reservationId, input.token)

  if (cancelledStatus(validated.status)) {
    return {
      status: validated.status,
      outcome: displayedOutcomeForReservation(validated),
      alreadyCancelled: true,
      message: 'This booking has already been cancelled. No duplicate refund was created.'
    }
  }
  if (validated.status !== 'confirmed') {
    throw new ServiceError(409, 'reservation_not_cancellable', 'This reservation is not in an active confirmed state.')
  }

  const outcome = outcomeForReservation(validated)
  const nextStatus = outcome.refundCents > 0 ? 'cancelled_refund_pending' : 'cancelled_no_refund'
  const transitioned = await getDb()
    .update(reservations)
    .set({ status: nextStatus, cancelledAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reservations.id, validated.id), eq(reservations.status, 'confirmed')))
    .returning()

  let reservation = transitioned[0]
  if (!reservation) {
    const rows = await getDb().select().from(reservations).where(eq(reservations.id, validated.id)).limit(1)
    const current = rows[0]
    if (!current) throw invalidCancellationCredentials()
    if (cancelledStatus(current.status)) {
      return {
        status: current.status,
        outcome: displayedOutcomeForReservation(current),
        alreadyCancelled: true,
        message: 'This booking has already been cancelled. No duplicate refund was created.'
      }
    }
    throw new ServiceError(409, 'reservation_not_cancellable', 'This reservation is not in an active confirmed state.')
  }

  await recordAuditEvent(getDb(), {
    reservationId: reservation.id,
    eventType: 'cancellation_accepted',
    metadata: { refundCents: outcome.refundCents, initialStatus: nextStatus }
  })

  if (outcome.refundCents > 0) {
    if (!reservation.stripePaymentIntentId) {
      await getDb()
        .update(reservations)
        .set({ status: 'cancelled_refund_failed', updatedAt: new Date() })
        .where(eq(reservations.id, reservation.id))
      await recordAuditEvent(getDb(), {
        reservationId: reservation.id,
        eventType: 'refund_creation_failed',
        metadata: { reason: 'missing_payment_intent' }
      })
      await alertRefundFailureSafely(reservation.id, 'Stripe payment intent was missing, so the refund could not be initiated.')
      reservation = { ...reservation, status: 'cancelled_refund_failed' }
    } else if (!reservation.stripeRefundId) {
      try {
        const refund = await createRefund({
          paymentIntentId: reservation.stripePaymentIntentId,
          amountCents: outcome.refundCents,
          reservationId: reservation.id
        })
        const refundSucceeded = refund.status === 'succeeded'
        const refundFailed = refund.status === 'failed' || refund.status === 'canceled'
        const updatedStatus = refundSucceeded ? 'cancelled_refunded' : refundFailed ? 'cancelled_refund_failed' : 'cancelled_refund_pending'
        const updatedRows = await getDb()
          .update(reservations)
          .set({
            stripeRefundId: refund.id,
            amountRefundedCents: refundSucceeded ? reservation.amountRefundedCents + refund.amount : reservation.amountRefundedCents,
            status: updatedStatus,
            updatedAt: new Date()
          })
          .where(eq(reservations.id, reservation.id))
          .returning()
        reservation = updatedRows[0] ?? { ...reservation, stripeRefundId: refund.id, status: updatedStatus }
        await recordAuditEvent(getDb(), {
          reservationId: reservation.id,
          eventType: refundSucceeded ? 'refund_succeeded' : refundFailed ? 'refund_failed' : 'refund_created',
          metadata: { refundId: refund.id, amountCents: refund.amount, status: refund.status }
        })
        if (refundFailed) await alertRefundFailureSafely(reservation.id, `Stripe refund ${refund.id} ended in status ${refund.status}.`)
      } catch (error) {
        await getDb()
          .update(reservations)
          .set({ status: 'cancelled_refund_failed', updatedAt: new Date() })
          .where(and(eq(reservations.id, reservation.id), eq(reservations.status, 'cancelled_refund_pending')))
        await recordAuditEvent(getDb(), {
          reservationId: reservation.id,
          eventType: 'refund_creation_failed',
          metadata: { errorType: error instanceof Error ? error.name : 'unknown' }
        })
        await alertRefundFailureSafely(reservation.id, 'Stripe rejected or failed to process the refund request.')
        reservation = { ...reservation, status: 'cancelled_refund_failed' }
      }
    }
  }

  await sendCancellationNotificationsSafely(reservation.id)

  return {
    status: reservation.status,
    outcome,
    alreadyCancelled: false,
    message:
      reservation.status === 'cancelled_refund_failed'
        ? 'Your booking was cancelled, but the refund needs staff review. The team has been alerted.'
        : outcome.refundCents > 0
          ? 'Your booking was cancelled and the refund has been initiated.'
          : 'Your booking was cancelled. No refund is due under the cancellation policy.'
  }
}
