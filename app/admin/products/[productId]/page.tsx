import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductForm } from '@/features/admin/components/product-form'
import { requireAdminPage } from '@/lib/server/services/auth'
import { getProductForAdmin } from '@/lib/server/services/catalog'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Edit product',
  robots: { index: false, follow: false }
}

type EditProductPageProps = { params: Promise<{ productId: string }> }

export default async function EditAdminProductPage({ params }: EditProductPageProps) {
  await requireAdminPage()
  const { productId } = await params
  const product = await getProductForAdmin(productId)
  if (!product) notFound()
  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-10">
        <div className="border-b border-ink/16 pb-8">
          <p className="editorial-label text-coral">Catalog administration</p>
          <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Edit {product.name}</h1>
        </div>
        <div className="mt-8"><ProductForm product={product} /></div>
      </div>
    </main>
  )
}
