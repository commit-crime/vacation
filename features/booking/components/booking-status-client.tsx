'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock3, Loader2, XCircle } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import type { BookingStatusResponse } from '@/lib/shared/types/booking'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'
import { cn } from '@/lib/shared/utils/cn'

type StatusState =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'loaded'; booking: BookingStatusResponse }

export function BookingStatusClient({ sessionId }: { sessionId?: string | undefined }) {
  const [status, setStatus] = useState<StatusState>(() =>
    sessionId
      ? { state: 'loading' }
      : { state: 'error', message: 'No checkout session was provided. If you completed payment, check your email or contact support.' }
  )

  useEffect(() => {
    if (!sessionId) return

    let cancelled = false
    let attempts = 0
    let timer: number | undefined

    async function poll() {
      try {
        const response = await fetch(`/api/booking-status?sessionId=${encodeURIComponent(sessionId ?? '')}`, { cache: 'no-store' })
        const body = (await response.json()) as BookingStatusResponse & { error?: { message?: string } }
        if (!response.ok) throw new Error(body.error?.message ?? 'Booking status is not available yet.')
        if (cancelled) return
        setStatus({ state: 'loaded', booking: body })
        attempts += 1
        if (body.status !== 'confirmed' && attempts < 30) timer = window.setTimeout(poll, 2500)
      } catch (error) {
        if (cancelled) return
        attempts += 1
        if (attempts >= 8) {
          setStatus({ state: 'error', message: error instanceof Error ? error.message : 'Booking status is not available yet.' })
        } else {
          timer = window.setTimeout(poll, 2500)
        }
      }
    }

    poll()
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [sessionId])

  return (
    <div className="mx-auto max-w-3xl rounded-[2rem] border border-ink/10 bg-white p-6 shadow-xl sm:p-8">
      {status.state === 'loading' || (status.state === 'loaded' && status.booking.status === 'held') ? (
        <div className="text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-coral" aria-hidden />
          <h1 className="mt-5 font-display text-4xl font-black text-ink">Confirming your payment…</h1>
          <p className="mt-3 leading-7 text-ink/68">Stripe has returned you to the site, but confirmation is completed only after the secure webhook is verified. This usually takes a few seconds.</p>
        </div>
      ) : null}

      {status.state === 'loaded' && status.booking.status === 'confirmed' ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-pine" aria-hidden />
          <p className="mt-4 text-xs font-black uppercase tracking-[0.2em] text-coral">Booking confirmed</p>
          <h1 className="mt-3 font-display text-5xl font-black text-ink">You’re officially going.</h1>
          <div className="mt-7 rounded-3xl bg-shell p-5 text-left">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Trip</dt><dd className="mt-1 font-bold text-ink">{status.booking.offeringTitle}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Dates</dt><dd className="mt-1 font-bold text-ink">{displayDateRange(status.booking.startDate, status.booking.endDate)}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Guests</dt><dd className="mt-1 font-bold text-ink">{status.booking.guestCount}</dd></div>
              <div><dt className="text-xs font-black uppercase tracking-[0.16em] text-moss">Paid</dt><dd className="mt-1 font-bold text-ink">{formatMoney(status.booking.amountTotalCents, status.booking.currency)}</dd></div>
            </dl>
          </div>
          <p className="mt-5 text-sm leading-6 text-ink/65">A confirmation email with your cancellation link is on its way. If it does not arrive, contact support rather than paying again.</p>
        </div>
      ) : null}

      {status.state === 'loaded' && status.booking.status !== 'confirmed' && status.booking.status !== 'held' ? (
        <div className="text-center">
          <Clock3 className="mx-auto h-12 w-12 text-sun" aria-hidden />
          <h1 className="mt-4 font-display text-4xl font-black text-ink">Payment is not active.</h1>
          <p className="mt-3 leading-7 text-ink/68">This checkout session is currently marked as {status.booking.status.replaceAll('_', ' ')}. If you believe payment completed, contact support before trying again.</p>
        </div>
      ) : null}

      {status.state === 'error' ? (
        <div className="text-center">
          <XCircle className="mx-auto h-12 w-12 text-[#a63c26]" aria-hidden />
          <h1 className="mt-4 font-display text-4xl font-black text-ink">We could not verify the booking yet.</h1>
          <p className="mt-3 leading-7 text-ink/68">{status.message}</p>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href="/faq" className={cn(buttonVariants({ variant: 'outline' }))}>Read booking policies</Link>
        <Link href="/" className={cn(buttonVariants({ variant: 'ghost' }))}>Return home</Link>
      </div>
    </div>
  )
}
