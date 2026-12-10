import { describe, expect, it } from 'vitest'
import { assertAllowedReservationTransition, canTransitionReservation, isTerminalReservationStatus } from '@/lib/server/services/state-machine'

describe('reservation state machine', () => {
  it('allows documented lifecycle transitions', () => {
    expect(canTransitionReservation('held', 'confirmed')).toBe(true)
    expect(canTransitionReservation('held', 'expired')).toBe(true)
    expect(canTransitionReservation('expired', 'confirmed')).toBe(true)
    expect(canTransitionReservation('confirmed', 'cancelled_refund_pending')).toBe(true)
    expect(canTransitionReservation('cancelled_refund_pending', 'cancelled_refunded')).toBe(true)
    expect(canTransitionReservation('cancelled_refund_pending', 'cancelled_refund_failed')).toBe(true)
  })

  it('rejects backward or nonsensical transitions', () => {
    expect(canTransitionReservation('confirmed', 'held')).toBe(false)
    expect(canTransitionReservation('cancelled_refunded', 'confirmed')).toBe(false)
    expect(() => assertAllowedReservationTransition('cancelled_refunded', 'confirmed')).toThrow()
  })

  it('marks terminal statuses', () => {
    expect(isTerminalReservationStatus('cancelled_refunded')).toBe(true)
    expect(isTerminalReservationStatus('cancelled_no_refund')).toBe(true)
    expect(isTerminalReservationStatus('held')).toBe(false)
  })
})
