'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OrderDTO } from '@/lib/shared/types/store'

export function OrderFulfillmentControl({ order }: { order: OrderDTO }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nextStatus = order.fulfillmentStatus === 'fulfilled' ? 'unfulfilled' : 'fulfilled'

  async function updateStatus() {
    setPending(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fulfillmentStatus: nextStatus })
      })
      const body = (await response.json()) as { error?: { message?: string } }
      if (!response.ok) throw new Error(body.error?.message ?? 'The order could not be updated.')
      router.refresh()
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'The order could not be updated.')
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button type="button" variant={order.fulfillmentStatus === 'fulfilled' ? 'outline' : 'primary'} size="sm" onClick={updateStatus} disabled={pending || (order.paymentStatus !== 'paid' && nextStatus === 'fulfilled')}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : nextStatus === 'fulfilled' ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Undo2 className="h-4 w-4" aria-hidden />}
        {nextStatus === 'fulfilled' ? 'Mark fulfilled' : 'Mark unfulfilled'}
      </Button>
      {error ? <span className="text-sm font-bold text-[#a63c26]">{error}</span> : null}
    </span>
  )
}
