import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/shared/utils/cn'

export default function NotFound() {
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.2em] text-coral">404</p>
      <h1 className="mt-3 font-display text-5xl tracking-[-0.03em] text-ink sm:text-6xl">This page is not on the shelf.</h1>
      <p className="mx-auto mt-4 max-w-xl text-ink/70">The product or page you requested does not exist or is no longer available.</p>
      <Link href="/shop" className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}>Browse the shop</Link>
    </main>
  )
}
