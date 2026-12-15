import { describe, expect, it } from 'vitest'
import { formatMoney } from '@/lib/shared/utils/money'

describe('formatMoney', () => {
  it('formats whole-dollar amounts without unnecessary cents', () => {
    expect(formatMoney(0)).toBe('$0')
    expect(formatMoney(500)).toBe('$5')
  })

  it('formats cents and grouping correctly', () => {
    expect(formatMoney(555)).toBe('$5.55')
    expect(formatMoney(123456)).toBe('$1,234.56')
  })
})
