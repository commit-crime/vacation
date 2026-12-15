import type { StoreFulfillmentStatus, StorePaymentStatus } from '@/lib/shared/types/store'
import { cn } from '@/lib/shared/utils/cn'

function label(value: string) {
  return value.replaceAll('_', ' ')
}

export function PaymentStatusBadge({ status }: { status: StorePaymentStatus }) {
  return (
    <span className={cn(
      'inline-flex rounded-full border px-3 py-1.5 editorial-label',
      status === 'paid' && 'border-pine/25 bg-pine/10 text-pine',
      status === 'pending_payment' && 'border-sun/35 bg-sun/15 text-[#76560e]',
      status === 'payment_review' && 'border-coral/35 bg-coral/12 text-coral',
      (status === 'payment_expired' || status === 'payment_failed') && 'border-ink/20 bg-ink/8 text-ink/62',
      status === 'refunded' && 'border-[#a63c26]/25 bg-[#a63c26]/10 text-[#a63c26]'
    )}>
      {label(status)}
    </span>
  )
}

export function FulfillmentStatusBadge({ status }: { status: StoreFulfillmentStatus }) {
  return (
    <span className={cn(
      'inline-flex rounded-full border px-3 py-1.5 editorial-label',
      status === 'fulfilled' ? 'border-sea/30 bg-sea/10 text-sea' : 'border-ink/20 bg-ink/8 text-ink/62'
    )}>
      {label(status)}
    </span>
  )
}
