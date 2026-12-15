import Link from 'next/link'
import { ProductImage } from '@/features/store/components/product-image'
import { FulfillmentStatusBadge, PaymentStatusBadge } from '@/features/store/components/order-status-badge'
import type { OrderDTO } from '@/lib/shared/types/store'
import { displayDateTime } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

export function OrderTotals({ order, dark = false }: { order: OrderDTO; dark?: boolean }) {
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between gap-4"><dt className={dark ? 'text-shell/65' : 'text-ink/62'}>Subtotal</dt><dd className="font-bold">{formatMoney(order.subtotalCents, order.currency)}</dd></div>
      <div className="flex justify-between gap-4"><dt className={dark ? 'text-shell/65' : 'text-ink/62'}>Shipping</dt><dd className="font-bold">{formatMoney(order.shippingCents, order.currency)}</dd></div>
      <div className="flex justify-between gap-4 border-t border-current/15 pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-display text-4xl leading-none tracking-[-0.035em]">{formatMoney(order.totalCents, order.currency)}</dd></div>
    </dl>
  )
}

export function OrderItemsList({ order }: { order: OrderDTO }) {
  return (
    <div className="space-y-3">
      {order.items.map((item) => (
        <div key={item.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-ink/10 bg-porcelain/86 p-3 shadow-[0_10px_30px_rgb(16_36_47/0.04)]">
          <ProductImage src={item.imagePath} alt="" sizes="4.5rem" className="aspect-square rounded-xl border border-ink/10" />
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <p className="font-bold text-ink">{item.productName}</p>
              <p className="mt-1 text-sm text-ink/62">{item.quantity} × {formatMoney(item.unitPriceCents, order.currency)}</p>
            </div>
            <p className="font-bold text-ink">{formatMoney(item.lineTotalCents, order.currency)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ShippingAddressBlock({ order }: { order: OrderDTO }) {
  const address = order.shippingAddress
  if (!address) return <p className="text-sm leading-6 text-ink/65">Shipping details will appear here after Stripe finishes checkout.</p>
  const lines = [address.name, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean)
  return (
    <address className="text-sm not-italic leading-6 text-ink/72">
      {lines.map((line) => <span key={line} className="block">{line}</span>)}
    </address>
  )
}

export function OrderCard({ order, hrefPrefix }: { order: OrderDTO; hrefPrefix: '/account/orders' | '/admin/orders' }) {
  return (
    <Link href={`${hrefPrefix}/${order.id}`} className="block rounded-[1.5rem] border border-ink/10 bg-porcelain/88 p-5 shadow-[0_14px_42px_rgb(16_36_47/0.05)] transition duration-300 hover:-translate-y-1 hover:border-coral/35 hover:shadow-[0_28px_70px_rgb(16_36_47/0.13)]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="editorial-label text-coral">{displayDateTime(order.createdAt)}</p>
          <h2 className="mt-2 font-display text-4xl leading-none tracking-[-0.035em] text-ink">{order.orderNumber}</h2>
          <p className="mt-2 text-sm text-ink/62">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items · {formatMoney(order.totalCents, order.currency)}</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <PaymentStatusBadge status={order.paymentStatus} />
          <FulfillmentStatusBadge status={order.fulfillmentStatus} />
        </div>
      </div>
      <p className="mt-4 line-clamp-1 text-sm text-ink/62">{order.items.map((item) => item.productName).join(' · ')}</p>
    </Link>
  )
}
