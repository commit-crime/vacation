import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/shared/utils/cn'

export default function NotFound() {
  return (
    <main id="main-content" className="bg-shell px-4 py-24 text-center">
      <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">404</p>
      <h1 className="mt-3 font-display text-5xl font-black text-ink">This page wandered off the itinerary.</h1>
      <p className="mx-auto mt-4 max-w-xl text-ink/70">The trip, rental, or page you requested does not exist or is no longer available.</p>
      <Link href="/" className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}>Return home</Link>
    </main>
  )
}
