import type { Metadata } from 'next'
import { OrderCard } from '@/features/store/components/order-summary'
import { requireAdminPage } from '@/lib/server/services/auth'
import { listOrdersForAdmin } from '@/lib/server/services/orders'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Manage orders',
  robots: { index: false, follow: false }
}

export default async function AdminOrdersPage() {
  await requireAdminPage()
  const orders = await listOrdersForAdmin()

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="border-b border-ink/16 pb-8">
          <p className="editorial-label text-coral">Order administration</p>
          <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Orders</h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/66">Newest orders first. Payment state is updated by signed Stripe webhooks; fulfillment state is controlled here.</p>
        </div>
        <div className="mt-8 space-y-4">
          {orders.length ? orders.map((order) => (
            <div key={order.id}>
              <OrderCard order={order} hrefPrefix="/admin/orders" />
              <p className="mt-1 px-1 text-xs font-bold uppercase tracking-[0.14em] text-ink/48">{order.customerName} · {order.customerEmail}</p>
            </div>
          )) : (
            <div className="premium-card p-10 text-center">
              <p className="font-display text-4xl leading-none text-ink">No orders yet.</p>
              <p className="mt-3 text-sm text-ink/65">Orders will appear here after customers begin checkout.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
