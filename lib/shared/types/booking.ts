export const reservationStatuses = [
  'held',
  'confirmed',
  'expired',
  'cancelled_refund_pending',
  'cancelled_refunded',
  'cancelled_refund_failed',
  'cancelled_no_refund'
] as const

export type ReservationStatus = (typeof reservationStatuses)[number]

export type AvailabilityReason =
  | 'inactive_offering'
  | 'invalid_date_range'
  | 'below_min_nights'
  | 'above_max_nights'
  | 'insufficient_capacity'
  | 'overlapping_reservation'
  | 'blackout_dates'
  | 'invalid_guest_count'
  | 'inactive_departure'
  | 'missing_departure'
  | 'missing_dates'

export type PriceBreakdown = {
  currency: 'usd'
  unitAmountCents: number
  quantity: number
  fixedFeeCents: number
  subtotalCents: number
  totalCents: number
  label: string
}

export type AvailabilityResult = {
  available: boolean
  remainingCapacity: number | null
  nightCount: number | null
  pricing: PriceBreakdown | null
  reasons: AvailabilityReason[]
}

export type CancellationOutcome = {
  eligibleNow: boolean
  refundCents: number
  deadlineIso: string | null
  message: string
}

export type BookingStatusResponse = {
  status: ReservationStatus
  offeringTitle: string
  startDate: string
  endDate: string
  guestCount: number
  amountTotalCents: number
  currency: string
}
