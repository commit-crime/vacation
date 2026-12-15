import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { FulfillmentStatusBadge, PaymentStatusBadge } from '@/features/store/components/order-status-badge'
import { OrderItemsList, OrderTotals, ShippingAddressBlock } from '@/features/store/components/order-summary'
import { requireAccountPage } from '@/lib/server/services/auth'
import { getOrderForUser } from '@/lib/server/services/orders'
import { displayDateTime } from '@/lib/shared/utils/dates'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Order details',
  robots: { index: false, follow: false }
}

type AccountOrderPageProps = { params: Promise<{ orderId: string }> }

export default async function AccountOrderDetailPage({ params }: AccountOrderPageProps) {
  const { orderId } = await params
  const user = await requireAccountPage()
  const order = await getOrderForUser(user, orderId)
  if (!order) notFound()

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <Link href="/account/orders" className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-porcelain/70 px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.15em] text-pine transition hover:border-coral/30 hover:text-coral"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to orders</Link>
        <div className="mt-6 flex flex-col justify-between gap-4 border-b border-ink/16 pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="editorial-label text-coral">Placed {displayDateTime(order.createdAt)}</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">{order.orderNumber}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <PaymentStatusBadge status={order.paymentStatus} />
            <FulfillmentStatusBadge status={order.fulfillmentStatus} />
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <section aria-labelledby="items-heading">
            <h2 id="items-heading" className="font-display text-4xl leading-none tracking-[-0.035em] text-ink">Items</h2>
            <div className="mt-5"><OrderItemsList order={order} /></div>
          </section>
          <aside className="space-y-5 lg:sticky lg:top-24">
            <section className="premium-card p-5" aria-labelledby="total-heading">
              <h2 id="total-heading" className="editorial-label text-coral">Total</h2>
              <div className="mt-4"><OrderTotals order={order} /></div>
              {order.paidAt ? <p className="mt-4 border-t border-ink/10 pt-3 text-xs font-bold uppercase tracking-[0.14em] text-pine">Paid {displayDateTime(order.paidAt)}</p> : null}
            </section>
            <section className="premium-card p-5" aria-labelledby="shipping-heading">
              <h2 id="shipping-heading" className="editorial-label text-coral">Shipping address</h2>
              <div className="mt-4"><ShippingAddressBlock order={order} /></div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}
