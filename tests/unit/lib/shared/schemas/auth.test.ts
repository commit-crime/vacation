import { describe, expect, it } from 'vitest'
import { deleteAccountRequestSchema, profileShippingAddressSchema, profileUpdateRequestSchema } from '@/lib/shared/schemas/auth'

describe('customer profile schemas', () => {
  const completeAddress = {
    name: 'Ada Lovelace',
    line1: '100 Test Street',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    country: 'US'
  }

  it('accepts a complete profile update with shipping details', () => {
    const parsed = profileUpdateRequestSchema.parse({
      name: 'Ada Lovelace',
      phone: '+1 555 0100',
      shippingAddress: completeAddress
    })
    expect(parsed.shippingAddress).toMatchObject({ line1: '100 Test Street', country: 'US' })
  })

  it('allows optional profile fields to be omitted or explicitly cleared', () => {
    expect(profileUpdateRequestSchema.safeParse({ name: 'Ada Lovelace' }).success).toBe(true)
    expect(profileUpdateRequestSchema.safeParse({ name: 'Ada Lovelace', phone: null, shippingAddress: null }).success).toBe(true)
  })

  it('rejects partial shipping addresses rather than saving unusable defaults', () => {
    expect(profileUpdateRequestSchema.safeParse({
      name: 'Ada Lovelace',
      shippingAddress: { line1: '100 Test Street' }
    }).success).toBe(false)
    expect(profileShippingAddressSchema.safeParse({ ...completeAddress, country: 'CA' }).success).toBe(false)
    expect(profileShippingAddressSchema.safeParse({ ...completeAddress, postalCode: 'bad postal!' }).success).toBe(false)
  })

  it('rejects unknown profile keys and empty delete-account passwords', () => {
    expect(profileUpdateRequestSchema.safeParse({ name: 'Ada Lovelace', role: 'admin' }).success).toBe(false)
    expect(deleteAccountRequestSchema.safeParse({ password: '' }).success).toBe(false)
    expect(deleteAccountRequestSchema.safeParse({ password: 'CorrectHorse123' }).success).toBe(true)
  })
})
