import type { Metadata } from 'next'
import { PackageCheck, ShieldCheck } from 'lucide-react'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { ProductGrid } from '@/features/store/components/product-grid'
import { listActiveProducts } from '@/lib/server/services/catalog'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Shop',
  description: 'Browse the active Golden Hour Goods catalog with live inventory and transparent pricing.',
  alternates: { canonical: '/shop' }
}

export default async function ShopPage() {
  const products = await listActiveProducts()
  const categories = new Set(products.map((product) => product.category)).size
  const inStock = products.filter((product) => product.inventoryCount > 0).length

  return (
    <main id="main-content" className="bg-shell py-10 lg:py-16">
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
        <MotionReveal>
          <section className="premium-card relative overflow-hidden p-7 sm:p-10 lg:p-12" aria-labelledby="shop-heading">
            <div className="ambient-orb right-[-6rem] top-[-8rem] h-72 w-72 bg-sun/35" aria-hidden />
            <div className="ambient-orb bottom-[-9rem] left-[35%] h-72 w-72 bg-sea/16" aria-hidden />
            <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="editorial-label text-coral">Shop the catalog</p>
                <h1 id="shop-heading" className="mt-4 max-w-4xl font-display text-6xl leading-[0.88] tracking-[-0.048em] text-ink sm:text-7xl lg:text-8xl">Everything currently in stock.</h1>
                <p className="mt-5 max-w-2xl text-lg leading-8 text-ink/66">A concise edit of practical goods with clear pricing, visible inventory, and secure Stripe-hosted checkout. Totals are verified again before payment starts.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:w-[28rem] lg:grid-cols-1">
                <div className="rounded-2xl border border-ink/10 bg-white/54 p-4">
                  <p className="editorial-label text-moss">Products</p>
                  <p className="mt-1 font-display text-4xl leading-none text-ink">{products.length}</p>
                </div>
                <div className="rounded-2xl border border-ink/10 bg-white/54 p-4">
                  <p className="editorial-label text-moss">In stock</p>
                  <p className="mt-1 font-display text-4xl leading-none text-ink">{inStock}</p>
                </div>
                <div className="rounded-2xl border border-ink/10 bg-white/54 p-4">
                  <p className="editorial-label text-moss">Categories</p>
                  <p className="mt-1 font-display text-4xl leading-none text-ink">{categories}</p>
                </div>
              </div>
            </div>
            <div className="relative mt-8 flex flex-wrap gap-2 border-t border-ink/10 pt-5">
              <span className="soft-chip"><PackageCheck className="h-3.5 w-3.5 text-coral" aria-hidden /> Inventory verified at checkout</span>
              <span className="soft-chip"><ShieldCheck className="h-3.5 w-3.5 text-coral" aria-hidden /> Secure card payment</span>
            </div>
          </section>
        </MotionReveal>

        <div className="mt-10">
          {products.length ? <ProductGrid products={products} priorityCount={3} /> : (
            <div className="premium-card p-10 text-center">
              <p className="font-display text-4xl leading-none text-ink">No active products yet.</p>
              <p className="mt-3 text-ink/65">The catalog is being prepared. Please check back soon.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
