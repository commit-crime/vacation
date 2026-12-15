import type { ShippingAddressDTO } from '@/lib/shared/types/store'

export function shippingAddressFromJson(value: unknown): ShippingAddressDTO | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const text = (key: string) => {
    const candidate = input[key]
    return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null
  }
  const address = {
    name: text('name'),
    line1: text('line1'),
    line2: text('line2'),
    city: text('city'),
    state: text('state'),
    postalCode: text('postalCode'),
    country: text('country')
  }
  return Object.values(address).some(Boolean) ? address : null
}
