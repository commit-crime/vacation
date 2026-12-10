import { describe, expect, it } from 'vitest'
import { calculateCancellationOutcome, cancellationDeadline } from '@/lib/server/services/cancellation'

const policy = { mode: 'full_before_cutoff', cutoffDays: 14 } as const

describe('cancellation cutoff calculation', () => {
  it('measures cutoff from start of the booking date in the offering timezone', () => {
    const deadline = cancellationDeadline('2027-03-12', 'America/Cancun', policy)
    expect(deadline?.toISODate()).toBe('2027-02-26')
    expect(deadline?.zoneName).toBe('America/Cancun')
    expect(deadline?.hour).toBe(0)
  })

  it('is refundable immediately before the cutoff and non-refundable after it', () => {
    const base = {
      startDate: '2027-03-12',
      timezone: 'America/Cancun',
      policy,
      amountTotalCents: 120000
    }
    const before = calculateCancellationOutcome({ ...base, now: new Date('2027-02-25T23:00:00Z') })
    expect(before.eligibleNow).toBe(true)
    expect(before.refundCents).toBe(120000)

    const after = calculateCancellationOutcome({ ...base, now: new Date('2027-02-27T00:00:00Z') })
    expect(after.eligibleNow).toBe(false)
    expect(after.refundCents).toBe(0)
  })

  it('does not refund amounts already refunded', () => {
    const outcome = calculateCancellationOutcome({
      startDate: '2027-03-12',
      timezone: 'America/Cancun',
      policy,
      amountTotalCents: 120000,
      amountAlreadyRefundedCents: 20000,
      now: new Date('2027-02-20T00:00:00Z')
    })
    expect(outcome.refundCents).toBe(100000)
  })

  it('supports non-refundable policies', () => {
    const outcome = calculateCancellationOutcome({
      startDate: '2027-03-12',
      timezone: 'America/Cancun',
      policy: { mode: 'non_refundable' },
      amountTotalCents: 120000,
      now: new Date('2027-02-20T00:00:00Z')
    })
    expect(outcome.refundCents).toBe(0)
    expect(outcome.eligibleNow).toBe(false)
  })
})
