import Link from 'next/link'
import type { Metadata } from 'next'
import { PlusCircle } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { ProductImage } from '@/features/store/components/product-image'
import { requireAdminPage } from '@/lib/server/services/auth'
import { listAllProductsForAdmin } from '@/lib/server/services/catalog'
import { cn } from '@/lib/shared/utils/cn'
import { formatMoney } from '@/lib/shared/utils/money'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Manage products',
  robots: { index: false, follow: false }
}

export default async function AdminProductsPage() {
  await requireAdminPage()
  const products = await listAllProductsForAdmin()

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 border-b border-ink/16 pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="editorial-label text-coral">Catalog administration</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Products</h1>
          </div>
          <Link href="/admin/products/new" className={cn(buttonVariants())}><PlusCircle className="h-4 w-4" aria-hidden /> New product</Link>
        </div>

        <div className="mt-8 overflow-x-auto rounded-[1.5rem] border border-ink/10 bg-porcelain/92 shadow-[0_16px_50px_rgb(16_36_47/0.06)]">
          <table className="min-w-full divide-y divide-ink/12 text-left text-sm">
            <thead className="bg-pine text-shell">
              <tr>
                <th scope="col" className="px-4 py-3 editorial-label">Product</th>
                <th scope="col" className="px-4 py-3 editorial-label">Price</th>
                <th scope="col" className="px-4 py-3 editorial-label">Inventory</th>
                <th scope="col" className="px-4 py-3 editorial-label">Status</th>
                <th scope="col" className="px-4 py-3 editorial-label"><span className="sr-only">Edit</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {products.map((product) => (
                <tr key={product.id} className="align-middle transition-colors hover:bg-shell/72">
                  <td className="px-4 py-4">
                    <div className="flex min-w-64 items-center gap-4">
                      <ProductImage src={product.imagePath} alt="" sizes="4rem" className="h-16 w-16 shrink-0 rounded-xl border border-ink/10" />
                      <div>
                        <p className="font-bold text-ink">{product.name}</p>
                        <p className="mt-1 text-xs text-ink/58">/{product.slug} · {product.category}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-bold text-ink">{formatMoney(product.priceCents)}</td>
                  <td className="px-4 py-4 text-ink/70">{product.inventoryCount}</td>
                  <td className="px-4 py-4">
                    <span className={product.active ? 'editorial-label rounded-full border border-pine/25 bg-pine/10 px-3 py-1.5 text-pine' : 'editorial-label rounded-full border border-ink/20 bg-ink/8 px-3 py-1.5 text-ink/55'}>{product.active ? 'Active' : 'Hidden'}</span>
                    {product.featured ? <span className="ml-2 editorial-label rounded-full border border-sun/35 bg-sun/15 px-3 py-1.5 text-[#76560e]">Featured</span> : null}
                  </td>
                  <td className="px-4 py-4 text-right"><Link href={`/admin/products/${product.id}`} className="font-bold text-pine underline decoration-coral/50 underline-offset-4 hover:text-coral">Edit</Link></td>
                </tr>
              ))}
              {products.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-ink/60">No products yet. Create the first catalog item.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  )
}
