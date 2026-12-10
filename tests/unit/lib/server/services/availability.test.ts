import { describe, expect, it } from 'vitest'
import { packageCapacityAvailable, rangesOverlap, rentalRangeConflictsWithBlackout } from '@/lib/server/services/availability'
import { rentalOfferings } from '@/lib/server/config/offerings'

describe('rangesOverlap', () => {
  it('detects overlapping half-open ranges', () => {
    expect(rangesOverlap('2027-03-10', '2027-03-15', '2027-03-14', '2027-03-20')).toBe(true)
    expect(rangesOverlap('2027-03-12', '2027-03-15', '2027-03-10', '2027-03-12')).toBe(false)
  })

  it('allows back-to-back stays where checkout equals check-in', () => {
    expect(rangesOverlap('2027-03-10', '2027-03-12', '2027-03-12', '2027-03-15')).toBe(false)
    expect(rangesOverlap('2027-03-12', '2027-03-15', '2027-03-10', '2027-03-12')).toBe(false)
  })
})

describe('rentalRangeConflictsWithBlackout', () => {
  it('treats blackout ranges with the same half-open semantics', () => {
    const rental = rentalOfferings().find((offering) => offering.blackoutRanges.length > 0)
    if (!rental) throw new Error('Expected rental blackout fixture')
    const blackout = rental.blackoutRanges[0]
    if (!blackout) throw new Error('Expected blackout range')
    expect(rentalRangeConflictsWithBlackout(rental, blackout.startDate, blackout.endDate)).toBe(true)
    expect(rentalRangeConflictsWithBlackout(rental, blackout.endDate, '2027-02-01')).toBe(false)
  })
})

describe('packageCapacityAvailable', () => {
  it('allows exactly remaining capacity and rejects one over', () => {
    expect(packageCapacityAvailable(10, 7, 3)).toBe(true)
    expect(packageCapacityAvailable(10, 7, 4)).toBe(false)
  })
})
