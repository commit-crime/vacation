import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { ProductImage } from '@/features/store/components/product-image'
import type { ProductDTO } from '@/lib/shared/types/store'
import { formatMoney } from '@/lib/shared/utils/money'

export function ProductCard({ product, priority = false }: { product: ProductDTO; priority?: boolean }) {
  const soldOut = product.inventoryCount <= 0
  return (
    <Link href={`/shop/${product.slug}`} className="group relative block overflow-hidden rounded-[1.65rem] border border-ink/12 bg-porcelain shadow-[0_18px_55px_rgb(16_36_47/0.07)] transition duration-500 hover:-translate-y-1.5 hover:border-coral/35 hover:shadow-[0_34px_90px_rgb(16_36_47/0.17)]">
      <div className="relative">
        <ProductImage src={product.imagePath} alt={product.imageAlt} priority={priority} sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 100vw" className="aspect-[4/3]" imageClassName="group-hover:scale-[1.055]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(16_36_47/0)_52%,rgb(16_36_47/0.22))] opacity-0 transition duration-500 group-hover:opacity-100" aria-hidden />
        <span className={soldOut ? 'soft-chip absolute left-4 top-4 border-[#a63c26]/16 bg-[#fff3ed]/88 text-[#a63c26]' : 'soft-chip absolute left-4 top-4 bg-porcelain/84'}>{soldOut ? 'Sold out' : `${product.inventoryCount} in stock`}</span>
        <span className="absolute bottom-4 right-4 flex h-11 w-11 translate-y-2 items-center justify-center rounded-full bg-porcelain text-ink opacity-0 shadow-xl transition duration-500 group-hover:translate-y-0 group-hover:opacity-100" aria-hidden>
          <ArrowUpRight className="h-5 w-5" />
        </span>
      </div>
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="editorial-label text-coral">{product.category}</p>
            <h3 className="mt-2 font-display text-[2rem] leading-[0.98] tracking-[-0.028em] text-ink transition-colors group-hover:text-pine">{product.name}</h3>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-ink/64">{product.summary}</p>
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-ink/10 pt-4">
          <p className="font-display text-[1.8rem] leading-none tracking-[-0.025em] text-pine">
            {formatMoney(product.priceCents)}
            {product.compareAtPriceCents ? <span className="ml-2 align-middle font-body text-sm font-bold normal-case tracking-normal text-ink/40 line-through">{formatMoney(product.compareAtPriceCents)}</span> : null}
          </p>
          <span className="hidden rounded-full border border-ink/10 px-3 py-1 text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-ink/48 transition group-hover:border-coral/25 group-hover:text-coral sm:inline-flex">View</span>
        </div>
      </div>
    </Link>
  )
}
