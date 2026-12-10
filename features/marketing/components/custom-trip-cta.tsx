import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

export function CustomTripCta() {
  return (
    <section className="bg-pine py-16 text-shell lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <MotionReveal>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-sun">Custom trips</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-black tracking-tight sm:text-5xl">Have a destination in mind but no time to plan?</h2>
          <p className="mt-4 max-w-2xl text-shell/75">Tell us the group, budget, dates, and vibe. Custom trips are inquiry-only in this version, so there is no payment pressure.</p>
        </MotionReveal>
        <Link href="/custom-trip" className={cn(buttonVariants({ size: 'lg' }), 'shrink-0')}>Start an inquiry <ArrowRight className="h-5 w-5" aria-hidden /></Link>
      </div>
    </section>
  )
}
