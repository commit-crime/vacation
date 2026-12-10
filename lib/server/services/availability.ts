import 'server-only'

import { and, eq, gt, lt, ne, or, sql, type SQL } from 'drizzle-orm'
import { DateTime } from 'luxon'
import { getDb, type DbClient, type DbTransaction } from '@/lib/server/db/client'
import { reservations } from '@/lib/server/db/schema'
import { getOfferingById } from '@/lib/server/config/offerings'
import { calculatePackagePrice, calculateRentalPrice } from '@/lib/server/services/pricing'
import type { AvailabilityReason, AvailabilityResult } from '@/lib/shared/types/booking'
import type { OfferingConfig, PackageDepartureConfig, RentalOfferingConfig } from '@/lib/shared/types/offerings'
import { nightCount } from '@/lib/shared/utils/dates'

export type AvailabilityInput = {
  offeringId: string
  departureId?: string | null | undefined
  startDate?: string | null | undefined
  endDate?: string | null | undefined
  guestCount: number
}

type QueryDb = Pick<DbClient, 'select'> | Pick<DbTransaction, 'select'>

export function rangesOverlap(startA: string, endA: string, startB: string, endB: string) {
  return startA < endB && endA > startB
}

export function packageCapacityAvailable(capacity: number, consumed: number, requested: number) {
  return requested > 0 && requested <= capacity - consumed
}

export function rentalRangeConflictsWithBlackout(rental: RentalOfferingConfig, startDate: string, endDate: string) {
  return rental.blackoutRanges.some((range) => rangesOverlap(range.startDate, range.endDate, startDate, endDate))
}

function blockingReservationCondition(now: Date) {
  return or(
    eq(reservations.status, 'confirmed'),
    and(eq(reservations.status, 'held'), gt(reservations.holdExpiresAt, now))
  )
}

function withExcludedReservation(condition: SQL | undefined, excludeReservationId?: string): SQL | undefined {
  if (!excludeReservationId) return condition
  return and(condition, ne(reservations.id, excludeReservationId))
}

async function consumedPackageCapacity(
  db: QueryDb,
  input: { offeringId: string; departureId: string; now: Date; excludeReservationId?: string }
) {
  const rows = await db
    .select({ consumed: sql<number>`coalesce(sum(${reservations.guestCount}), 0)::int`.mapWith(Number) })
    .from(reservations)
    .where(
      withExcludedReservation(
        and(
          eq(reservations.offeringId, input.offeringId),
          eq(reservations.departureId, input.departureId),
          blockingReservationCondition(input.now)
        ),
        input.excludeReservationId
      )
    )
  return rows[0]?.consumed ?? 0
}

async function overlappingRentalReservationCount(
  db: QueryDb,
  input: { offeringId: string; startDate: string; endDate: string; now: Date; excludeReservationId?: string }
) {
  const rows = await db
    .select({ count: sql<number>`count(*)::int`.mapWith(Number) })
    .from(reservations)
    .where(
      withExcludedReservation(
        and(
          eq(reservations.offeringId, input.offeringId),
          eq(reservations.offeringType, 'rental'),
          blockingReservationCondition(input.now),
          lt(reservations.startDate, input.endDate),
          gt(reservations.endDate, input.startDate)
        ),
        input.excludeReservationId
      )
    )
  return rows[0]?.count ?? 0
}

function validatePackageBasics(
  offering: Extract<OfferingConfig, { type: 'package' }>,
  input: AvailabilityInput
) {
  const reasons: AvailabilityReason[] = []
  const departure = input.departureId
    ? offering.departures.find((candidate) => candidate.id === input.departureId)
    : undefined

  const todayInOfferingZone = DateTime.now().setZone(offering.timezone).toISODate()
  if (!departure) reasons.push('missing_departure')
  else if (!departure.active || (todayInOfferingZone !== null && departure.startDate < todayInOfferingZone)) reasons.push('inactive_departure')

  if (!Number.isInteger(input.guestCount) || input.guestCount < offering.minGuests || input.guestCount > offering.maxGuests) {
    reasons.push('invalid_guest_count')
  }

  return { departure, reasons }
}

function validateRentalBasics(rental: RentalOfferingConfig, input: AvailabilityInput) {
  const reasons: AvailabilityReason[] = []
  const startDate = input.startDate ?? null
  const endDate = input.endDate ?? null
  let nights: number | null = null

  if (!startDate || !endDate) {
    reasons.push('missing_dates')
  } else {
    const start = DateTime.fromISO(startDate, { zone: 'utc' })
    const end = DateTime.fromISO(endDate, { zone: 'utc' })
    const todayInRentalZone = DateTime.now().setZone(rental.timezone).toISODate()
    if (!start.isValid || !end.isValid || endDate <= startDate || (todayInRentalZone !== null && startDate < todayInRentalZone)) {
      reasons.push('invalid_date_range')
    } else {
      nights = nightCount(startDate, endDate)
      if (nights < rental.minNights) reasons.push('below_min_nights')
      if (nights > rental.maxNights) reasons.push('above_max_nights')
      if (rentalRangeConflictsWithBlackout(rental, startDate, endDate)) reasons.push('blackout_dates')
    }
  }

  if (!Number.isInteger(input.guestCount) || input.guestCount < 1 || input.guestCount > rental.maxGuests) {
    reasons.push('invalid_guest_count')
  }

  return { startDate, endDate, nights, reasons }
}

async function evaluatePackageAvailability(
  db: QueryDb,
  offering: Extract<OfferingConfig, { type: 'package' }>,
  input: AvailabilityInput,
  options: { now: Date; excludeReservationId?: string }
): Promise<AvailabilityResult> {
  const { departure, reasons } = validatePackageBasics(offering, input)
  let remainingCapacity: number | null = null

  if (departure?.active) {
    const consumed = await consumedPackageCapacity(db, {
      offeringId: offering.id,
      departureId: departure.id,
      now: options.now,
      ...(options.excludeReservationId ? { excludeReservationId: options.excludeReservationId } : {})
    })
    remainingCapacity = Math.max(0, departure.capacity - consumed)
    if (!packageCapacityAvailable(departure.capacity, consumed, input.guestCount) && !reasons.includes('invalid_guest_count')) {
      reasons.push('insufficient_capacity')
    }
  }

  const pricing = departure ? calculatePackagePrice(departure, input.guestCount) : null
  return {
    available: reasons.length === 0,
    remainingCapacity,
    nightCount: null,
    pricing,
    reasons
  }
}

async function evaluateRentalAvailability(
  db: QueryDb,
  rental: RentalOfferingConfig,
  input: AvailabilityInput,
  options: { now: Date; excludeReservationId?: string }
): Promise<AvailabilityResult> {
  const { startDate, endDate, nights, reasons } = validateRentalBasics(rental, input)

  if (startDate && endDate && nights && nights > 0) {
    const overlaps = await overlappingRentalReservationCount(db, {
      offeringId: rental.id,
      startDate,
      endDate,
      now: options.now,
      ...(options.excludeReservationId ? { excludeReservationId: options.excludeReservationId } : {})
    })
    if (overlaps > 0) reasons.push('overlapping_reservation')
  }

  const pricing = startDate && endDate && nights && nights > 0 ? calculateRentalPrice(rental, startDate, endDate) : null
  return {
    available: reasons.length === 0,
    remainingCapacity: reasons.includes('overlapping_reservation') ? 0 : startDate && endDate && nights && nights > 0 ? 1 : null,
    nightCount: nights,
    pricing,
    reasons
  }
}

export async function evaluateAvailability(
  input: AvailabilityInput,
  options: { db?: QueryDb; now?: Date; excludeReservationId?: string } = {}
): Promise<AvailabilityResult> {
  const offering = getOfferingById(input.offeringId)
  const now = options.now ?? new Date()
  if (!offering) {
    return { available: false, remainingCapacity: null, nightCount: null, pricing: null, reasons: ['inactive_offering'] }
  }

  const db = options.db ?? getDb()
  const evalOptions = {
    now,
    ...(options.excludeReservationId ? { excludeReservationId: options.excludeReservationId } : {})
  }
  if (offering.type === 'package') return evaluatePackageAvailability(db, offering, input, evalOptions)
  return evaluateRentalAvailability(db, offering, input, evalOptions)
}

export function inventoryKeyForSelection(offering: OfferingConfig, departure?: PackageDepartureConfig | null) {
  return offering.type === 'package' ? `package-departure:${departure?.id ?? 'unknown'}` : `rental:${offering.id}`
}
