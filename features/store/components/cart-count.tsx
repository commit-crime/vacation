'use client'

import { useEffect, useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import { CART_CHANGED_EVENT, readStoredCart } from '@/features/store/lib/cart-storage'

export function CartCount() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    function update() {
      setCount(readStoredCart().reduce((sum, item) => sum + item.quantity, 0))
    }
    update()
    window.addEventListener(CART_CHANGED_EVENT, update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(CART_CHANGED_EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [])

  return (
    <span className="relative inline-flex items-center gap-2">
      <ShoppingBag className="h-4 w-4" aria-hidden />
      <span>Cart</span>
      <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-[0.62rem] font-black text-pine" aria-label={`${count} cart items`}>{count}</span>
    </span>
  )
}
