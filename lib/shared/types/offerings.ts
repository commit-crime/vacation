export type OfferingType = 'package' | 'rental'

export type CancellationPolicyConfig =
  | {
      mode: 'full_before_cutoff'
      cutoffDays: number
    }
  | {
      mode: 'non_refundable'
    }

export type PackageDepartureConfig = {
  id: string
  startDate: string
  endDate: string
  capacity: number
  pricePerPersonCents: number
  active: boolean
}

export type OfferingBaseConfig = {
  id: string
  slug: string
  active: boolean
  title: string
  destination: string
  summary: string
  description: string
  imageKeys: string[]
  imageAlts: string[]
  timezone: string
  cancellationPolicy: CancellationPolicyConfig
  highlights: string[]
  inclusions: string[]
}

export type PackageOfferingConfig = OfferingBaseConfig & {
  type: 'package'
  minGuests: number
  maxGuests: number
  departures: PackageDepartureConfig[]
}

export type RentalOfferingConfig = OfferingBaseConfig & {
  type: 'rental'
  nightlyRateCents: number
  fixedFeeCents: number
  minNights: number
  maxNights: number
  maxGuests: number
  blackoutRanges: Array<{ startDate: string; endDate: string }>
}

export type OfferingConfig = PackageOfferingConfig | RentalOfferingConfig
export type PublicOfferingConfig = OfferingConfig
