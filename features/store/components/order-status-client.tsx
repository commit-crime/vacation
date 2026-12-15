'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock3, Loader2, XCircle } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { clearStoredCart, clearStoredCheckoutAttempt } from '@/features/store/lib/cart-storage'
import type { OrderStatusResponse } from '@/lib/shared/types/store'
import { cn } from '@/lib/shared/utils/cn'
import { formatMoney } from '@/lib/shared/utils/money'

type StatusState =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'loaded'; order: OrderStatusResponse }

function statusLabel(value: string) {
  return value.replaceAll('_', ' ')
}

export function OrderStatusClient({ sessionId }: { sessionId?: string | undefined }) {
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
        const response = await fetch(`/api/order-status?sessionId=${encodeURIComponent(sessionId ?? '')}`, { cache: 'no-store' })
        const body = (await response.json()) as OrderStatusResponse & { error?: { message?: string } }
        if (!response.ok) throw new Error(body.error?.message ?? 'Order status is not available yet.')
        if (cancelled) return
        setStatus({ state: 'loaded', order: body })
        if (body.paymentStatus === 'paid') {
          clearStoredCart()
          clearStoredCheckoutAttempt()
        }
        attempts += 1
        if (body.paymentStatus === 'pending_payment' && attempts < 30) {
          timer = window.setTimeout(poll, 2500)
        } else if (body.paymentStatus === 'pending_payment') {
          setStatus({ state: 'error', message: 'Payment is still pending confirmation. If Stripe completed the charge, wait a minute and check your order email or contact support before checking out again.' })
        }
      } catch (error) {
        if (cancelled) return
        attempts += 1
        if (attempts >= 8) setStatus({ state: 'error', message: error instanceof Error ? error.message : 'Order status is not available yet.' })
        else timer = window.setTimeout(poll, 2500)
      }
    }

    poll()
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [sessionId])

  const loading = status.state === 'loading' || (status.state === 'loaded' && status.order.paymentStatus === 'pending_payment')

  return (
    <div aria-live="polite" className="mx-auto max-w-3xl premium-card p-6 sm:p-8">
      {loading ? (
        <div className="text-center">
          <Loader2 className="mx-auto h-11 w-11 animate-spin text-coral" aria-hidden />
          <h1 className="mt-5 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">Confirming your payment…</h1>
          <p className="mx-auto mt-4 max-w-xl leading-7 text-ink/68">Stripe has returned you to the store. The order is confirmed only after the signed webhook is verified, which usually takes a few seconds.</p>
        </div>
      ) : null}

      {status.state === 'loaded' && status.order.paymentStatus === 'paid' ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-pine" aria-hidden />
          <p className="mt-4 editorial-label text-coral">Order confirmed</p>
          <h1 className="mt-3 font-display text-6xl leading-[0.84] tracking-[-0.05em] text-ink">Thank you.</h1>
          <div className="mt-7 rounded-2xl border border-ink/10 bg-shell/78 p-5 text-left">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="editorial-label text-moss">Order</dt><dd className="mt-1 font-bold text-ink">{status.order.orderNumber}</dd></div>
              <div><dt className="editorial-label text-moss">Paid</dt><dd className="mt-1 font-bold text-ink">{formatMoney(status.order.totalCents, status.order.currency)}</dd></div>
              <div><dt className="editorial-label text-moss">Fulfillment</dt><dd className="mt-1 font-bold text-ink">{statusLabel(status.order.fulfillmentStatus)}</dd></div>
              <div><dt className="editorial-label text-moss">Payment</dt><dd className="mt-1 font-bold text-ink">{statusLabel(status.order.paymentStatus)}</dd></div>
            </dl>
          </div>
          <p className="mt-5 text-sm leading-6 text-ink/65">A confirmation email is on its way. If you sign in or create an account with the same email and verify it, this order will also appear in your order history.</p>
        </div>
      ) : null}

      {status.state === 'loaded' && status.order.paymentStatus !== 'paid' && status.order.paymentStatus !== 'pending_payment' ? (
        <div className="text-center">
          <Clock3 className="mx-auto h-12 w-12 text-sun" aria-hidden />
          <h1 className="mt-4 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">Payment needs review.</h1>
          <p className="mt-3 leading-7 text-ink/68">This order is currently marked as {statusLabel(status.order.paymentStatus)}. If payment completed, contact support before trying again.</p>
        </div>
      ) : null}

      {status.state === 'error' ? (
        <div className="text-center">
          <XCircle className="mx-auto h-12 w-12 text-[#a63c26]" aria-hidden />
          <h1 className="mt-4 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">We could not verify the order yet.</h1>
          <p className="mt-3 leading-7 text-ink/68">{status.message}</p>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href="/account/orders" className={cn(buttonVariants({ variant: 'outline' }))}>View order history</Link>
        <Link href="/shop" className={cn(buttonVariants({ variant: 'ghost' }))}>Continue shopping</Link>
      </div>
    </div>
  )
}
