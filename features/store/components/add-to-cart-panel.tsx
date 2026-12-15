'use client'

import { useState } from 'react'
import { MAX_CART_ITEM_QUANTITY } from '@/lib/shared/constants/store'
import Link from 'next/link'
import { CheckCircle2, Loader2, ShoppingBag } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { addStoredCartItem } from '@/features/store/lib/cart-storage'
import type { ProductDTO } from '@/lib/shared/types/store'
import { cn } from '@/lib/shared/utils/cn'
import { formatMoney } from '@/lib/shared/utils/money'

export function AddToCartPanel({ product }: { product: ProductDTO }) {
  const maxQuantity = Math.max(0, Math.min(MAX_CART_ITEM_QUANTITY, product.inventoryCount))
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [pending, setPending] = useState(false)
  const soldOut = maxQuantity <= 0

  function addToCart() {
    if (soldOut) return
    setPending(true)
    addStoredCartItem(product.id, quantity)
    window.setTimeout(() => {
      setPending(false)
      setAdded(true)
    }, 180)
  }

  return (
    <div className="premium-card p-5 sm:p-6">
      <div className="flex items-end justify-between gap-4 border-b border-ink/10 pb-5">
        <div>
          <p className="editorial-label text-coral">Price</p>
          <p className="mt-2 font-display text-5xl leading-none tracking-[-0.035em] text-ink">{formatMoney(product.priceCents)}</p>
          {product.compareAtPriceCents ? <p className="mt-1 text-sm font-bold text-ink/45 line-through">{formatMoney(product.compareAtPriceCents)}</p> : null}
        </div>
        <p className={soldOut ? 'editorial-label text-[#a63c26]' : 'editorial-label text-pine'}>{soldOut ? 'Sold out' : `${product.inventoryCount} available`}</p>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor="quantity">Quantity</Label>
        <Select id="quantity" value={quantity} onChange={(event) => setQuantity(Number.parseInt(event.target.value, 10))} disabled={soldOut}>
          {Array.from({ length: Math.max(1, maxQuantity) }, (_, index) => index + 1).map((count) => (
            <option key={count} value={count}>{count}</option>
          ))}
        </Select>
      </div>

      <Button type="button" size="lg" className="mt-6 w-full" disabled={soldOut || pending} onClick={addToCart}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ShoppingBag className="h-5 w-5" aria-hidden />}
        {soldOut ? 'Sold out' : 'Add to cart'}
      </Button>
      {added ? (
        <div className="availability-swap mt-4 rounded-2xl border border-pine/18 bg-pine/8 p-4" role="status">
          <p className="flex items-center gap-2 text-sm font-bold text-pine"><CheckCircle2 className="h-5 w-5" aria-hidden /> Added to your cart.</p>
          <Link href="/cart" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>Review cart and checkout</Link>
        </div>
      ) : null}
      <p className="mt-4 text-xs leading-5 text-ink/60">Inventory and pricing are verified again on the server before Stripe checkout starts.</p>
    </div>
  )
}
