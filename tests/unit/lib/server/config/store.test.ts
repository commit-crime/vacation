import { afterEach, describe, expect, it, vi } from 'vitest'
import { getShippingFlatRateCents } from '@/lib/server/config/store'

afterEach(() => vi.unstubAllEnvs())

describe('shipping configuration', () => {
  it('defaults to free shipping', () => {
    vi.stubEnv('SHIPPING_FLAT_RATE_CENTS', '')
    expect(getShippingFlatRateCents()).toBe(0)
  })

  it('accepts nonnegative integer cent amounts', () => {
    vi.stubEnv('SHIPPING_FLAT_RATE_CENTS', '899')
    expect(getShippingFlatRateCents()).toBe(899)
  })

  it('rejects negative, fractional, and nonnumeric amounts', () => {
    for (const value of ['-1', '1.5', 'abc']) {
      vi.stubEnv('SHIPPING_FLAT_RATE_CENTS', value)
      expect(() => getShippingFlatRateCents()).toThrow(/SHIPPING_FLAT_RATE_CENTS/)
    }
  })
})
