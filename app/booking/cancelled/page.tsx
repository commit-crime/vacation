import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/shared/utils/cn'

export const metadata: Metadata = {
  title: 'Checkout cancelled',
  robots: { index: false, follow: false }
}

export default function BookingCancelledPage() {
  return (
    <main id="main-content" className="bg-shell px-4 py-20 text-center">
      <div className="mx-auto max-w-2xl border border-ink/16 bg-porcelain p-8 shadow-[0_28px_80px_rgb(20_33_28/0.12)]">
        <p className="editorial-label text-coral">Checkout not completed</p>
        <h1 className="mt-3 font-display text-6xl leading-[0.85] tracking-[-0.05em] text-ink">No payment was taken.</h1>
        <p className="mt-4 leading-7 text-ink/70">You left Stripe Checkout before completing payment. Temporary inventory holds expire automatically, so you can start again while availability remains.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/packages" className={cn(buttonVariants())}>Browse packages</Link>
          <Link href="/rentals" className={cn(buttonVariants({ variant: 'outline' }))}>Browse rentals</Link>
        </div>
      </div>
    </main>
  )
}
