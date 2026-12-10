import 'server-only'

import type { PriceBreakdown } from '@/lib/shared/types/booking'
import type { PackageDepartureConfig, RentalOfferingConfig } from '@/lib/shared/types/offerings'
import { nightCount } from '@/lib/shared/utils/dates'

export function calculatePackagePrice(departure: PackageDepartureConfig, guestCount: number): PriceBreakdown {
  if (!Number.isInteger(guestCount) || guestCount <= 0) throw new Error('Guest count must be a positive integer')
  const subtotalCents = departure.pricePerPersonCents * guestCount
  return {
    currency: 'usd',
    unitAmountCents: departure.pricePerPersonCents,
    quantity: guestCount,
    fixedFeeCents: 0,
    subtotalCents,
    totalCents: subtotalCents,
    label: 'Package traveler'
  }
}

export function calculateRentalPrice(rental: RentalOfferingConfig, startDate: string, endDate: string): PriceBreakdown {
  const nights = nightCount(startDate, endDate)
  if (!Number.isInteger(nights) || nights <= 0) throw new Error('Rental night count must be positive')
  const subtotalCents = rental.nightlyRateCents * nights
  const totalCents = subtotalCents + rental.fixedFeeCents
  return {
    currency: 'usd',
    unitAmountCents: rental.nightlyRateCents,
    quantity: nights,
    fixedFeeCents: rental.fixedFeeCents,
    subtotalCents,
    totalCents,
    label: 'Rental night'
  }
}
