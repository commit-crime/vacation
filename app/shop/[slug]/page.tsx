import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, ShieldCheck, Truck } from 'lucide-react'
import { AddToCartPanel } from '@/features/store/components/add-to-cart-panel'
import { ProductCard } from '@/features/store/components/product-card'
import { ProductImage } from '@/features/store/components/product-image'
import { getActiveProductBySlug, listActiveProducts } from '@/lib/server/services/catalog'
import { getAppUrl } from '@/lib/server/config/site'

export const dynamic = 'force-dynamic'

type ProductPageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await getActiveProductBySlug(slug)
  if (!product) return { title: 'Product not found', robots: { index: false, follow: false } }
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: `/shop/${product.slug}` },
    openGraph: { images: [{ url: product.imagePath, alt: product.imageAlt }] }
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = await getActiveProductBySlug(slug)
  if (!product) notFound()
  const allProducts = await listActiveProducts()
  const related = allProducts.filter((candidate) => candidate.id !== product.id && candidate.category === product.category).slice(0, 3)
  const fallbackRelated = related.length ? related : allProducts.filter((candidate) => candidate.id !== product.id).slice(0, 3)
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.summary,
    image: new URL(product.imagePath, getAppUrl()).toString(),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'USD',
      price: (product.priceCents / 100).toFixed(2),
      availability: product.inventoryCount > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
    }
  }

  return (
    <main id="main-content" className="bg-shell py-8 lg:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c') }} />
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
        <Link href="/shop" className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-porcelain/70 px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.15em] text-pine transition hover:border-coral/30 hover:text-coral"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to shop</Link>
        <div className="mt-7 grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(24rem,0.95fr)] lg:items-start">
          <div>
            <ProductImage src={product.imagePath} alt={product.imageAlt} priority sizes="(min-width: 1024px) 52vw, 100vw" className="aspect-[4/3] rounded-[2rem] border border-ink/10 shadow-[0_34px_100px_rgb(16_36_47/0.14)]" />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <p className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-porcelain/82 p-4 shadow-[0_10px_30px_rgb(16_36_47/0.05)] text-sm font-bold text-ink/70"><Truck className="h-5 w-5 text-coral" aria-hidden /> Ships to US addresses in 3–7 business days.</p>
              <p className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-porcelain/82 p-4 shadow-[0_10px_30px_rgb(16_36_47/0.05)] text-sm font-bold text-ink/70"><ShieldCheck className="h-5 w-5 text-coral" aria-hidden /> Payment is handled on Stripe-hosted checkout.</p>
            </div>
          </div>
          <div>
            <p className="editorial-label text-coral">{product.category}</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.86] tracking-[-0.048em] text-ink sm:text-7xl lg:text-8xl">{product.name}</h1>
            <p className="mt-5 text-xl leading-8 text-ink/70">{product.summary}</p>
            <div className="mt-7"><AddToCartPanel product={product} /></div>
            <div className="prose prose-neutral mt-8 max-w-none rounded-[1.5rem] border border-ink/10 bg-porcelain/62 p-6 text-ink/72 shadow-[0_14px_45px_rgb(16_36_47/0.05)]">
              {product.description.split(/\n{2,}/).map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 24)}`} className="leading-7">{paragraph}</p>)}
            </div>
          </div>
        </div>

        {fallbackRelated.length ? (
          <section className="mt-18 border-t border-ink/10 pt-12" aria-labelledby="related-products">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="editorial-label text-coral">Keep looking</p>
                <h2 id="related-products" className="mt-2 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">You may also like</h2>
              </div>
              <Link href="/shop" className="link-underline text-[0.74rem] font-extrabold uppercase tracking-[0.16em] text-pine hover:text-coral">View all</Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {fallbackRelated.map((relatedProduct) => <ProductCard key={relatedProduct.id} product={relatedProduct} />)}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}
