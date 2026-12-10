import { describe, expect, it } from 'vitest'
import { calculatePackagePrice, calculateRentalPrice } from '@/lib/server/services/pricing'
import { packageOfferings, rentalOfferings } from '@/lib/server/config/offerings'

describe('calculatePackagePrice', () => {
  it('multiplies per-person cents by traveler count using integer arithmetic', () => {
    const departure = packageOfferings()[0]?.departures[0]
    if (!departure) throw new Error('Expected configured package departure')
    expect(calculatePackagePrice(departure, 3)).toMatchObject({
      currency: 'usd',
      unitAmountCents: departure.pricePerPersonCents,
      quantity: 3,
      fixedFeeCents: 0,
      subtotalCents: departure.pricePerPersonCents * 3,
      totalCents: departure.pricePerPersonCents * 3
    })
  })

  it('rejects non-positive guest counts', () => {
    const departure = packageOfferings()[0]?.departures[0]
    if (!departure) throw new Error('Expected configured package departure')
    expect(() => calculatePackagePrice(departure, 0)).toThrow()
  })
})

describe('calculateRentalPrice', () => {
  it('uses half-open night count and adds the fixed fee once', () => {
    const rental = rentalOfferings()[0]
    if (!rental) throw new Error('Expected configured rental')
    const result = calculateRentalPrice(rental, '2027-03-12', '2027-03-16')
    expect(result.quantity).toBe(4)
    expect(result.subtotalCents).toBe(rental.nightlyRateCents * 4)
    expect(result.totalCents).toBe(rental.nightlyRateCents * 4 + rental.fixedFeeCents)
  })

  it('rejects checkout dates that do not produce positive nights', () => {
    const rental = rentalOfferings()[0]
    if (!rental) throw new Error('Expected configured rental')
    expect(() => calculateRentalPrice(rental, '2027-03-16', '2027-03-16')).toThrow()
  })
})
