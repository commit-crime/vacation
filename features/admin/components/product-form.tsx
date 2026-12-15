'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { ProductDTO } from '@/lib/shared/types/store'

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function centsInput(cents: number | null) {
  return cents === null ? '' : (cents / 100).toFixed(2)
}

type ProductFormState = {
  name: string
  slug: string
  summary: string
  description: string
  category: string
  imagePath: string
  imageAlt: string
  price: string
  compareAtPrice: string
  inventoryCount: string
  active: boolean
  featured: boolean
}

function initialState(product?: ProductDTO): ProductFormState {
  return {
    name: product?.name ?? '',
    slug: product?.slug ?? '',
    summary: product?.summary ?? '',
    description: product?.description ?? '',
    category: product?.category ?? 'Goods',
    imagePath: product?.imagePath ?? '/media/products/weekender-bag.svg',
    imageAlt: product?.imageAlt ?? '',
    price: product ? centsInput(product.priceCents) : '',
    compareAtPrice: product ? centsInput(product.compareAtPriceCents) : '',
    inventoryCount: product ? String(product.inventoryCount) : '0',
    active: product?.active ?? true,
    featured: product?.featured ?? false
  }
}

export function ProductForm({ product }: { product?: ProductDTO }) {
  const router = useRouter()
  const [values, setValues] = useState<ProductFormState>(() => initialState(product))
  const [slugTouched, setSlugTouched] = useState(Boolean(product))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function update<Key extends keyof ProductFormState>(key: Key, value: ProductFormState[Key]) {
    setValues((current) => {
      const next = { ...current, [key]: value }
      if (key === 'name' && !slugTouched) next.slug = slugify(String(value))
      return next
    })
  }

  function centsFromDollars(value: string) {
    const parsed = Number.parseFloat(value)
    if (!Number.isFinite(parsed)) return null
    return Math.round(parsed * 100)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const priceCents = centsFromDollars(values.price)
    const compareAtPriceCents = values.compareAtPrice.trim() ? centsFromDollars(values.compareAtPrice) : null
    const inventoryCount = Number(values.inventoryCount)
    if (priceCents === null || priceCents <= 0) {
      setError('Enter a valid price.')
      return
    }
    if (values.compareAtPrice.trim() && compareAtPriceCents === null) {
      setError('Enter a valid compare-at price or leave it blank.')
      return
    }
    if (!Number.isInteger(inventoryCount) || inventoryCount < 0) {
      setError('Enter a valid nonnegative inventory count.')
      return
    }

    const payload = {
      name: values.name,
      slug: values.slug,
      summary: values.summary,
      description: values.description,
      category: values.category,
      imagePath: values.imagePath,
      imageAlt: values.imageAlt,
      priceCents,
      compareAtPriceCents,
      inventoryCount,
      active: values.active,
      featured: values.featured
    }

    setPending(true)
    try {
      const response = await fetch(product ? `/api/admin/products/${product.id}` : '/api/admin/products', {
        method: product ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const body = (await response.json()) as { error?: { message?: string } }
      if (!response.ok) throw new Error(body.error?.message ?? 'The product could not be saved.')
      router.push('/admin/products')
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'The product could not be saved.')
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="premium-card p-5 sm:p-7">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Product name</Label>
          <Input id="name" value={values.name} onChange={(event) => update('name', event.target.value)} required minLength={2} maxLength={160} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">URL slug</Label>
          <Input id="slug" value={values.slug} onChange={(event) => { setSlugTouched(true); update('slug', slugify(event.target.value)) }} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" />
          <p className="text-xs text-ink/55">Used at /shop/{values.slug || 'product-slug'}</p>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor="summary">Summary</Label>
        <Textarea id="summary" value={values.summary} onChange={(event) => update('summary', event.target.value)} required minLength={10} maxLength={280} className="min-h-20" />
      </div>
      <div className="mt-5 space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" value={values.description} onChange={(event) => update('description', event.target.value)} required minLength={20} maxLength={6000} className="min-h-40" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Input id="category" value={values.category} onChange={(event) => update('category', event.target.value)} required maxLength={80} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="price">Price (USD)</Label>
          <Input id="price" type="number" min="0.01" step="0.01" value={values.price} onChange={(event) => update('price', event.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="compareAtPrice">Compare-at price <span className="font-normal text-ink/50">(optional)</span></Label>
          <Input id="compareAtPrice" type="number" min="0.01" step="0.01" value={values.compareAtPrice} onChange={(event) => update('compareAtPrice', event.target.value)} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="imagePath">Image path or https URL</Label>
          <Input id="imagePath" value={values.imagePath} onChange={(event) => update('imagePath', event.target.value)} required />
          <p className="text-xs leading-5 text-ink/55">Use a local path such as /media/products/weekender-bag.svg or an https image URL.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="imageAlt">Image alt text</Label>
          <Input id="imageAlt" value={values.imageAlt} onChange={(event) => update('imageAlt', event.target.value)} required maxLength={220} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="inventoryCount">Inventory</Label>
          <Input id="inventoryCount" type="number" min="0" step="1" value={values.inventoryCount} onChange={(event) => update('inventoryCount', event.target.value)} required />
          <p className="text-xs leading-5 text-ink/55">This is currently available inventory. Pending checkouts temporarily reduce it until they expire or pay.</p>
        </div>
        <label className="flex items-center gap-3 self-end rounded-xl border border-ink/10 bg-shell/78 p-3 font-bold text-ink">
          <input type="checkbox" checked={values.active} onChange={(event) => update('active', event.target.checked)} className="h-4 w-4 accent-[#153e55]" />
          Active in storefront
        </label>
        <label className="flex items-center gap-3 self-end rounded-xl border border-ink/10 bg-shell/78 p-3 font-bold text-ink">
          <input type="checkbox" checked={values.featured} onChange={(event) => update('featured', event.target.checked)} className="h-4 w-4 accent-[#153e55]" />
          Featured product
        </label>
      </div>

      {error ? <div className="mt-5"><ErrorMessage>{error}</ErrorMessage></div> : null}
      <Button type="submit" size="lg" className="mt-7" disabled={pending}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Save className="h-5 w-5" aria-hidden />}
        {product ? 'Save product' : 'Create product'}
      </Button>
    </form>
  )
}
