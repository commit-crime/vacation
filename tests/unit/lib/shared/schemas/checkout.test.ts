import { describe, expect, it } from 'vitest'
import { checkoutRequestSchema } from '@/lib/shared/schemas/checkout'

const valid = {
  offeringId: 'rental-gulf-shores-beach-house',
  departureId: null,
  startDate: '2027-03-12',
  endDate: '2027-03-16',
  guestCount: 4,
  policyAcknowledged: true,
  customer: { name: 'Jordan Smith', email: 'jordan@example.com', phone: '+15555550123' },
  idempotencyKey: crypto.randomUUID()
}

describe('checkoutRequestSchema', () => {
  it('accepts a valid rental checkout request', () => {
    expect(checkoutRequestSchema.safeParse(valid).success).toBe(true)
  })

  it('requires explicit cancellation-policy acknowledgment', () => {
    expect(checkoutRequestSchema.safeParse({ ...valid, policyAcknowledged: false }).success).toBe(false)
  })

  it('rejects impossible calendar dates and unexpected fields', () => {
    expect(checkoutRequestSchema.safeParse({ ...valid, startDate: '2027-02-30' }).success).toBe(false)
    expect(checkoutRequestSchema.safeParse({ ...valid, priceCents: 1 }).success).toBe(false)
  })
})
