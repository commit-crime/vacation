import { describe, expect, it } from 'vitest'
import { sanitizeNextPath } from '@/lib/shared/utils/navigation'

describe('sanitizeNextPath', () => {
  it('accepts internal absolute paths', () => {
    expect(sanitizeNextPath('/admin')).toBe('/admin')
    expect(sanitizeNextPath('/account/orders?id=1')).toBe('/account/orders?id=1')
  })

  it('rejects external and protocol-relative redirects', () => {
    expect(sanitizeNextPath('https://evil.example')).toBe('/account')
    expect(sanitizeNextPath('//evil.example')).toBe('/account')
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/account')
  })

  it('rejects control characters and non-strings', () => {
    expect(sanitizeNextPath('/account\n.evil')).toBe('/account')
    expect(sanitizeNextPath(null)).toBe('/account')
    expect(sanitizeNextPath(undefined, '/shop')).toBe('/shop')
  })
})
