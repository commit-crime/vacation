import { describe, expect, it } from 'vitest'
import { offerings, packageOfferings, rentalOfferings } from '@/lib/server/config/offerings'

describe('offering configuration', () => {
  it('contains valid active package and rental launch fixtures', () => {
    expect(packageOfferings().length).toBeGreaterThan(0)
    expect(rentalOfferings().length).toBeGreaterThan(0)
  })

  it('uses unique ids and slugs', () => {
    expect(new Set(offerings.map((offering) => offering.id)).size).toBe(offerings.length)
    expect(new Set(offerings.map((offering) => offering.slug)).size).toBe(offerings.length)
  })
})
