'use client'

import { useEffect, useState } from 'react'
import type { AvailabilityResult } from '@/lib/shared/types/booking'
import type { PublicOfferingConfig } from '@/lib/shared/types/offerings'

type Selection = {
  departureId?: string | undefined
  startDate?: string | undefined
  endDate?: string | undefined
  guestCount?: number | undefined
}

type AvailabilityState = {
  loading: boolean
  result: AvailabilityResult | null
  error: string | null
}

function canQuery(offering: PublicOfferingConfig, selection: Selection) {
  if (!selection.guestCount || selection.guestCount < 1) return false
  if (offering.type === 'package') return Boolean(selection.departureId)
  return Boolean(selection.startDate && selection.endDate)
}

export function useAvailability(offering: PublicOfferingConfig, selection: Selection): AvailabilityState {
  const [state, setState] = useState<AvailabilityState>({ loading: false, result: null, error: null })
  const queryable = canQuery(offering, selection)

  useEffect(() => {
    if (!canQuery(offering, selection)) return

    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      setState((current) => ({ ...current, loading: true, error: null }))
      const params = new URLSearchParams({ offeringId: offering.id, guestCount: String(selection.guestCount) })
      if (offering.type === 'package' && selection.departureId) params.set('departureId', selection.departureId)
      if (offering.type === 'rental') {
        params.set('startDate', selection.startDate ?? '')
        params.set('endDate', selection.endDate ?? '')
      }

      try {
        const response = await fetch(`/api/availability?${params.toString()}`, { signal: controller.signal, cache: 'no-store' })
        const body = (await response.json()) as AvailabilityResult & { error?: { message?: string } }
        if (!response.ok) throw new Error(body.error?.message ?? 'Availability could not be checked.')
        setState({ loading: false, result: body, error: null })
      } catch (error) {
        if (controller.signal.aborted) return
        setState({ loading: false, result: null, error: error instanceof Error ? error.message : 'Availability could not be checked.' })
      }
    }, 300)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [offering, selection])

  if (!queryable) return { loading: false, result: null, error: null }
  return state
}
