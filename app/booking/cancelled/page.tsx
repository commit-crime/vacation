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
      <div className="mx-auto max-w-2xl rounded-[2rem] bg-white p-8 shadow-xl">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Checkout not completed</p>
        <h1 className="mt-3 font-display text-5xl font-black text-ink">No payment was taken.</h1>
        <p className="mt-4 leading-7 text-ink/70">You left Stripe Checkout before completing payment. Temporary inventory holds expire automatically, so you can start again while availability remains.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/packages" className={cn(buttonVariants())}>Browse packages</Link>
          <Link href="/rentals" className={cn(buttonVariants({ variant: 'outline' }))}>Browse rentals</Link>
        </div>
      </div>
    </main>
  )
}
