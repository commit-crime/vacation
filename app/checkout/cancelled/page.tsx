import Link from 'next/link'
import type { Metadata } from 'next'
import { XCircle } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/shared/utils/cn'

export const metadata: Metadata = {
  title: 'Checkout cancelled',
  robots: { index: false, follow: false }
}

export default function CheckoutCancelledPage() {
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-2xl premium-card p-8 text-center">
        <XCircle className="mx-auto h-12 w-12 text-[#a63c26]" aria-hidden />
        <p className="mt-4 editorial-label text-coral">Checkout cancelled</p>
        <h1 className="mt-3 font-display text-6xl leading-[0.84] tracking-[-0.05em] text-ink">No payment was completed.</h1>
        <p className="mt-4 text-sm leading-6 text-ink/66">Your cart is still stored in this browser. Any temporary inventory hold will expire automatically if the checkout session remains unpaid.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/cart" className={cn(buttonVariants({ size: 'lg' }))}>Return to cart</Link>
          <Link href="/shop" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>Continue shopping</Link>
        </div>
      </div>
    </main>
  )
}
