'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CancellationOutcome, ReservationStatus } from '@/lib/shared/types/booking'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

type Summary = {
  valid: true
  status: ReservationStatus
  offeringTitle: string
  startDate: string
  endDate: string
  guestCount: number
  amountTotalCents: number
  cancellationOutcome: CancellationOutcome
}

type ConfirmResult = {
  status: ReservationStatus
  alreadyCancelled: boolean
  message: string
}

type State =
  | { state: 'loading' }
  | { state: 'invalid'; message: string }
  | { state: 'ready'; summary: Summary }
  | { state: 'done'; summary: Summary; result: ConfirmResult }

export function CancellationClient({ reservationId }: { reservationId: string }) {
  const [state, setState] = useState<State>({ state: 'loading' })
  const tokenRef = useRef<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const rawToken = decodeURIComponent(window.location.hash.replace(/^#/, ''))
    if (!rawToken) {
      queueMicrotask(() => setState({ state: 'invalid', message: 'This cancellation link is incomplete. Open the full link from your confirmation email.' }))
      return
    }
    tokenRef.current = rawToken

    async function validate() {
      try {
        const response = await fetch('/api/cancellation/validate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reservationId, token: rawToken })
        })
        const body = (await response.json()) as Summary & { error?: { message?: string } }
        if (!response.ok || !body.valid) throw new Error('This cancellation link is invalid or no longer available.')
        setState({ state: 'ready', summary: body })
      } catch (error) {
        setState({ state: 'invalid', message: error instanceof Error ? error.message : 'This cancellation link is invalid or no longer available.' })
      }
    }
    validate()
  }, [reservationId])

  async function confirmCancellation(summary: Summary) {
    const token = tokenRef.current
    if (!token) return
    setSubmitting(true)
    try {
      const response = await fetch('/api/cancellation/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reservationId, token, confirm: true })
      })
      const body = (await response.json()) as ConfirmResult & { error?: { message?: string } }
      if (!response.ok) throw new Error(body.error?.message ?? 'The cancellation could not be completed. Please try again or contact support.')
      setState({ state: 'done', summary, result: body })
    } catch (error) {
      setState({ state: 'invalid', message: error instanceof Error ? error.message : 'The cancellation could not be completed.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl rounded-[2rem] border border-ink/10 bg-white p-6 shadow-xl sm:p-8">
      {state.state === 'loading' ? (
        <div className="text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-coral" aria-hidden />
          <h1 className="mt-5 font-display text-4xl font-black text-ink">Validating your secure link…</h1>
        </div>
      ) : null}

      {state.state === 'invalid' ? (
        <div className="text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-[#a63c26]" aria-hidden />
          <h1 className="mt-4 font-display text-4xl font-black text-ink">Cancellation unavailable</h1>
          <p className="mt-4 leading-7 text-ink/70">{state.message}</p>
        </div>
      ) : null}

      {state.state === 'ready' ? (
        <div>
          <ShieldCheck className="h-11 w-11 text-pine" aria-hidden />
          <p className="mt-4 text-xs font-black uppercase tracking-[0.2em] text-coral">Secure cancellation</p>
          <h1 className="mt-3 font-display text-5xl font-black text-ink">Review before you cancel.</h1>
          <div className="mt-7 rounded-3xl bg-shell p-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Trip</dt><dd className="mt-1 font-bold text-ink">{state.summary.offeringTitle}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Dates</dt><dd className="mt-1 font-bold text-ink">{displayDateRange(state.summary.startDate, state.summary.endDate)}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Guests</dt><dd className="mt-1 font-bold text-ink">{state.summary.guestCount}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Paid</dt><dd className="mt-1 font-bold text-ink">{formatMoney(state.summary.amountTotalCents)}</dd></div>
            </dl>
          </div>
          <div className="mt-5 rounded-3xl border border-coral/25 bg-[#fff7ef] p-5">
            <h2 className="font-bold text-ink">Cancellation outcome</h2>
            <p className="mt-2 text-sm leading-6 text-ink/72">{state.summary.cancellationOutcome.message}</p>
            {state.summary.cancellationOutcome.refundCents > 0 ? <p className="mt-2 font-display text-3xl font-black text-pine">{formatMoney(state.summary.cancellationOutcome.refundCents)} refund</p> : null}
          </div>
          {state.summary.status === 'confirmed' ? (
            <Button size="lg" variant="primary" className="mt-7 w-full" disabled={submitting} onClick={() => confirmCancellation(state.summary)}>
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
              Confirm cancellation
            </Button>
          ) : (
            <p className="mt-7 rounded-2xl bg-sand p-4 text-center text-sm font-bold text-ink">This reservation is not currently active and cannot be cancelled again.</p>
          )}
        </div>
      ) : null}

      {state.state === 'done' ? (
        <div className="text-center">
          <ShieldCheck className="mx-auto h-12 w-12 text-pine" aria-hidden />
          <h1 className="mt-4 font-display text-4xl font-black text-ink">Cancellation processed</h1>
          <p className="mt-4 leading-7 text-ink/70">{state.result.message}</p>
          <p className="mt-3 text-sm font-bold text-pine">Status: {state.result.status.replaceAll('_', ' ')}</p>
        </div>
      ) : null}
    </div>
  )
}
