import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, ClipboardList, Package, PlusCircle, UsersRound } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { requireAdminPage } from '@/lib/server/services/auth'
import { listAllProductsForAdmin } from '@/lib/server/services/catalog'
import { listOrdersForAdmin } from '@/lib/server/services/orders'
import { cn } from '@/lib/shared/utils/cn'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Store admin',
  robots: { index: false, follow: false }
}

export default async function AdminDashboardPage() {
  await requireAdminPage()
  const [products, orders] = await Promise.all([listAllProductsForAdmin(), listOrdersForAdmin()])
  const activeProducts = products.filter((product) => product.active).length
  const unfulfilledPaidOrders = orders.filter((order) => order.paymentStatus === 'paid' && order.fulfillmentStatus === 'unfulfilled').length
  const reviewOrders = orders.filter((order) => order.paymentStatus === 'payment_review').length

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="border-b border-ink/16 pb-8">
          <p className="editorial-label text-coral">Administration</p>
          <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Store control room.</h1>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <div className="premium-card p-6">
            <Package className="h-8 w-8 text-coral" aria-hidden />
            <p className="mt-4 font-display text-6xl leading-none tracking-[-0.05em] text-ink">{activeProducts}</p>
            <p className="mt-2 editorial-label text-moss">Active products</p>
          </div>
          <div className="premium-card p-6">
            <ClipboardList className="h-8 w-8 text-coral" aria-hidden />
            <p className="mt-4 font-display text-6xl leading-none tracking-[-0.05em] text-ink">{unfulfilledPaidOrders}</p>
            <p className="mt-2 editorial-label text-moss">Paid orders to fulfill</p>
          </div>
          <div className="premium-card p-6">
            <ClipboardList className="h-8 w-8 text-[#a63c26]" aria-hidden />
            <p className="mt-4 font-display text-6xl leading-none tracking-[-0.05em] text-ink">{reviewOrders}</p>
            <p className="mt-2 editorial-label text-moss">Payments needing review</p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          <section className="premium-card-dark p-6 text-shell" aria-labelledby="catalog-admin-heading">
            <h2 id="catalog-admin-heading" className="font-display text-5xl leading-none tracking-[-0.04em]">Catalog</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-shell/68">Create products, edit copy and imagery, control inventory, and decide which items are active or featured.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/admin/products" className={cn(buttonVariants({ variant: 'inverse' }))}>Manage products <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              <Link href="/admin/products/new" className={cn(buttonVariants(), '')}><PlusCircle className="h-4 w-4" aria-hidden /> New product</Link>
            </div>
          </section>
          <section className="premium-card p-6" aria-labelledby="orders-admin-heading">
            <ClipboardList className="h-8 w-8 text-coral" aria-hidden />
            <h2 id="orders-admin-heading" className="mt-4 font-display text-5xl leading-none tracking-[-0.04em] text-ink">Orders</h2>
            <p className="mt-3 text-sm leading-6 text-ink/66">Inspect payment state, customer details, shipping addresses, and fulfillment.</p>
            <Link href="/admin/orders" className={cn(buttonVariants({ variant: 'outline' }), 'mt-6')}>Manage orders <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </section>
          <section className="premium-card p-6" aria-labelledby="customers-admin-heading">
            <UsersRound className="h-8 w-8 text-coral" aria-hidden />
            <h2 id="customers-admin-heading" className="mt-4 font-display text-5xl leading-none tracking-[-0.04em] text-ink">Customers</h2>
            <p className="mt-3 text-sm leading-6 text-ink/66">Review registered accounts and guest customers, then expand a customer to inspect their orders.</p>
            <Link href="/admin/customers" className={cn(buttonVariants({ variant: 'outline' }), 'mt-6')}>View customers <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </section>
        </div>
      </div>
    </main>
  )
}
