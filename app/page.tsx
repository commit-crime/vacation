import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, PackageCheck, ShieldCheck, Truck, UserRound } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { ProductGrid } from '@/features/store/components/product-grid'
import { StoreHomeHero } from '@/features/store/components/store-home-hero'
import { StoreTicker } from '@/features/store/components/store-ticker'
import { listActiveProducts, listFeaturedProducts } from '@/lib/server/services/catalog'
import { cn } from '@/lib/shared/utils/cn'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Useful goods, clear prices, secure checkout',
  description: 'Shop a carefully edited catalog of useful goods with transparent pricing, secure Stripe checkout, guest ordering, and optional customer accounts.',
  alternates: { canonical: '/' }
}

function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <MotionReveal className="flex flex-col justify-between gap-5 border-b border-ink/10 pb-7 sm:flex-row sm:items-end">
      <div>
        <p className="editorial-label text-coral">{eyebrow}</p>
        <h2 className="mt-3 max-w-3xl font-display text-5xl leading-[0.94] tracking-[-0.04em] text-ink sm:text-6xl">{title}</h2>
      </div>
      {href && linkLabel ? (
        <Link href={href} className="group inline-flex items-center gap-2 rounded-full border border-ink/12 bg-porcelain/70 px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.15em] text-pine transition hover:border-coral/30 hover:text-coral">
          {linkLabel} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      ) : null}
    </MotionReveal>
  )
}

export default async function HomePage() {
  const featured = await listFeaturedProducts(3)
  const activeProducts = featured.length >= 3 ? [] : await listActiveProducts()
  const featuredIds = new Set(featured.map((product) => product.id))
  const products = [...featured, ...activeProducts.filter((product) => !featuredIds.has(product.id))].slice(0, 3)

  return (
    <main id="main-content">
      <StoreHomeHero />
      <StoreTicker />

      <section className="border-b border-ink/10 bg-shell py-10" aria-label="Store promises">
        <div className="mx-auto grid max-w-[92rem] gap-4 px-4 sm:grid-cols-3 sm:px-6 lg:px-10">
          {[
            { icon: ShieldCheck, title: 'Stripe-hosted payment', copy: 'Card details never touch this store.' },
            { icon: Truck, title: 'US shipping', copy: 'Address collection and delivery estimate at checkout.' },
            { icon: PackageCheck, title: 'Verified inventory', copy: 'Stock and price are checked again server-side.' }
          ].map((item, index) => (
            <MotionReveal key={item.title} delay={index * 0.06}>
              <div className="premium-card flex items-start gap-4 p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coral/10 text-coral"><item.icon className="h-5 w-5" aria-hidden /></span>
                <div>
                  <p className="font-extrabold text-ink">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-ink/62">{item.copy}</p>
                </div>
              </div>
            </MotionReveal>
          ))}
        </div>
      </section>

      <section className="bg-shell py-16 lg:py-24" aria-labelledby="featured-products">
        <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
          <SectionHeading eyebrow="Featured products" title="A small catalog, edited hard." href="/shop" linkLabel="View all products" />
          <div className="mt-12">
            {products.length ? <ProductGrid products={products} priorityCount={1} /> : (
              <div className="premium-card p-10 text-center">
                <p className="font-display text-4xl leading-none text-ink">Products are being prepared.</p>
                <p className="mt-3 text-ink/65">Check back soon or contact the store for early availability.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="texture-grain border-y border-ink/10 bg-[#eee4d1] py-16 lg:py-24" aria-labelledby="accounts">
        <div className="mx-auto grid max-w-[92rem] gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-10">
          <MotionReveal>
            <p className="editorial-label text-coral">Accounts are optional</p>
            <h2 id="accounts" className="mt-3 font-display text-6xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-7xl">Checkout as a guest. Return with clarity.</h2>
            <p className="mt-6 max-w-xl text-lg leading-8 text-ink/66">The store does not force account creation. When you do sign up, verified email matching keeps eligible guest orders private and visible in one place.</p>
          </MotionReveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: PackageCheck, title: 'Guest checkout', copy: 'Buy without a password. Stripe emails the receipt and the store sends an order confirmation after verified payment.' },
              { icon: UserRound, title: 'Order history', copy: 'Create an account before checkout, or verify the same email later to see eligible guest orders in one place.', link: true }
            ].map((card, index) => (
              <MotionReveal key={card.title} delay={index * 0.08}>
                <div className="premium-card h-full p-6 transition duration-300 hover:-translate-y-1 hover:shadow-[0_34px_90px_rgb(16_36_47/0.14)]">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-coral/10 text-coral"><card.icon className="h-6 w-6" aria-hidden /></span>
                  <h3 className="mt-5 font-display text-4xl leading-none tracking-[-0.032em] text-ink">{card.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-ink/64">{card.copy}</p>
                  {card.link ? <Link href="/signup" className="link-underline mt-5 inline-flex items-center gap-2 text-[0.72rem] font-extrabold uppercase tracking-[0.16em] text-pine hover:text-coral">Sign up <ArrowRight className="h-4 w-4" aria-hidden /></Link> : null}
                </div>
              </MotionReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-shell px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <MotionReveal>
          <div className="premium-card-dark relative mx-auto max-w-6xl overflow-hidden p-8 text-center text-shell sm:p-12">
            <div className="ambient-orb left-[-5rem] top-[-7rem] h-64 w-64 bg-sun/28" aria-hidden />
            <div className="ambient-orb bottom-[-8rem] right-[-5rem] h-72 w-72 bg-coral/28" aria-hidden />
            <div className="relative">
              <p className="editorial-label text-sun">Ready when you are</p>
              <p className="mx-auto mt-4 max-w-3xl font-display text-5xl leading-[0.94] tracking-[-0.04em] sm:text-6xl">Browse the catalog, check live stock, and pay through secure Stripe checkout.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/shop" className={cn(buttonVariants({ size: 'lg' }))}>Start shopping</Link>
                <Link href="/faq" className={cn(buttonVariants({ variant: 'inverse', size: 'lg' }))}>Read store policies</Link>
              </div>
            </div>
          </div>
        </MotionReveal>
      </section>
    </main>
  )
}
