import 'server-only'

import type { ReservationStatus } from '@/lib/shared/types/booking'

const allowedTransitions: Record<ReservationStatus, ReservationStatus[]> = {
  held: ['confirmed', 'expired'],
  confirmed: ['cancelled_refund_pending', 'cancelled_no_refund'],
  expired: ['confirmed'],
  cancelled_refund_pending: ['cancelled_refunded', 'cancelled_refund_failed'],
  cancelled_refunded: [],
  cancelled_refund_failed: [],
  cancelled_no_refund: []
}

export function canTransitionReservation(from: ReservationStatus, to: ReservationStatus) {
  return from === to || allowedTransitions[from].includes(to)
}

export function isTerminalReservationStatus(status: ReservationStatus) {
  return allowedTransitions[status].length === 0
}

export function assertAllowedReservationTransition(from: ReservationStatus, to: ReservationStatus) {
  if (!canTransitionReservation(from, to)) throw new Error(`Invalid reservation transition from ${from} to ${to}`)
}

export { allowedTransitions }
