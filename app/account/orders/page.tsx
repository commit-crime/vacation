import Link from 'next/link'
import type { Metadata } from 'next'
import { buttonVariants } from '@/components/ui/button'
import { OrderCard } from '@/features/store/components/order-summary'
import { requireAccountPage } from '@/lib/server/services/auth'
import { listOrdersForUser } from '@/lib/server/services/orders'
import { cn } from '@/lib/shared/utils/cn'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Order history',
  robots: { index: false, follow: false }
}

export default async function AccountOrdersPage() {
  const user = await requireAccountPage()
  const orders = await listOrdersForUser(user)

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="border-b border-ink/16 pb-8">
          <p className="editorial-label text-coral">Order history</p>
          <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Your orders</h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/66">
            Signed-in orders appear here immediately. Guest orders using {user.email} appear only after your email is verified.
          </p>
        </div>
        <div className="mt-8 space-y-4">
          {orders.length ? orders.map((order) => <OrderCard key={order.id} order={order} hrefPrefix="/account/orders" />) : (
            <div className="premium-card p-10 text-center">
              <p className="font-display text-4xl leading-none text-ink">No orders yet.</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink/65">When you place an order, its payment and fulfillment status will appear here.</p>
              <Link href="/shop" className={cn(buttonVariants(), 'mt-6')}>Shop products</Link>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
