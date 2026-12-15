import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { OrderFulfillmentControl } from '@/features/admin/components/order-fulfillment-control'
import { FulfillmentStatusBadge, PaymentStatusBadge } from '@/features/store/components/order-status-badge'
import { OrderItemsList, OrderTotals, ShippingAddressBlock } from '@/features/store/components/order-summary'
import { requireAdminPage } from '@/lib/server/services/auth'
import { getOrderForAdmin } from '@/lib/server/services/orders'
import { displayDateTime } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin order details',
  robots: { index: false, follow: false }
}

type AdminOrderPageProps = { params: Promise<{ orderId: string }> }

export default async function AdminOrderDetailPage({ params }: AdminOrderPageProps) {
  await requireAdminPage()
  const { orderId } = await params
  const order = await getOrderForAdmin(orderId)
  if (!order) notFound()

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <Link href="/admin/orders" className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-porcelain/70 px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.15em] text-pine transition hover:border-coral/30 hover:text-coral"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to orders</Link>
        <div className="mt-6 flex flex-col justify-between gap-4 border-b border-ink/16 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-label text-coral">Placed {displayDateTime(order.createdAt)}</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">{order.orderNumber}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PaymentStatusBadge status={order.paymentStatus} />
            <FulfillmentStatusBadge status={order.fulfillmentStatus} />
            <OrderFulfillmentControl order={order} />
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <section aria-labelledby="items-heading">
            <h2 id="items-heading" className="font-display text-4xl leading-none tracking-[-0.035em] text-ink">Items</h2>
            <div className="mt-5"><OrderItemsList order={order} /></div>
          </section>
          <aside className="space-y-5 lg:sticky lg:top-24">
            <section className="premium-card p-5" aria-labelledby="customer-heading">
              <h2 id="customer-heading" className="editorial-label text-coral">Customer</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-ink/55">Name</dt><dd className="mt-0.5 font-bold text-ink">{order.customerName}</dd></div>
                <div><dt className="text-ink/55">Email</dt><dd className="mt-0.5 break-all font-bold text-ink">{order.customerEmail}</dd></div>
                {order.customerPhone ? <div><dt className="text-ink/55">Phone</dt><dd className="mt-0.5 font-bold text-ink">{order.customerPhone}</dd></div> : null}
              </dl>
            </section>
            <section className="premium-card p-5" aria-labelledby="shipping-heading">
              <h2 id="shipping-heading" className="editorial-label text-coral">Shipping address</h2>
              <div className="mt-4"><ShippingAddressBlock order={order} /></div>
            </section>
            <section className="premium-card-dark p-5 text-shell" aria-labelledby="total-heading">
              <h2 id="total-heading" className="editorial-label text-sun">Total</h2>
              <div className="mt-4"><OrderTotals order={order} dark /></div>
              {order.amountRefundedCents > 0 ? <p className="mt-4 border-t border-shell/12 pt-3 text-sm font-bold text-shell">Refunded: {formatMoney(order.amountRefundedCents, order.currency)}</p> : null}
              {order.paidAt ? <p className="mt-4 border-t border-shell/12 pt-3 text-xs font-bold uppercase tracking-[0.14em] text-shell/60">Paid {displayDateTime(order.paidAt)}</p> : null}
            </section>
            <section className="premium-card p-5" aria-labelledby="stripe-heading">
              <h2 id="stripe-heading" className="editorial-label text-coral">Stripe references</h2>
              <dl className="mt-4 space-y-3 text-xs leading-5">
                <div><dt className="font-bold text-ink/55">Checkout session</dt><dd className="mt-0.5 break-all font-mono text-ink">{order.stripeCheckoutSessionId ?? 'Not created'}</dd></div>
                <div><dt className="font-bold text-ink/55">Payment intent</dt><dd className="mt-0.5 break-all font-mono text-ink">{order.stripePaymentIntentId ?? 'Not captured'}</dd></div>
                <div><dt className="font-bold text-ink/55">Charge</dt><dd className="mt-0.5 break-all font-mono text-ink">{order.stripeChargeId ?? 'Not captured'}</dd></div>
                {order.stripeRefundId ? <div><dt className="font-bold text-ink/55">Latest refund</dt><dd className="mt-0.5 break-all font-mono text-ink">{order.stripeRefundId}</dd></div> : null}
              </dl>
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}
