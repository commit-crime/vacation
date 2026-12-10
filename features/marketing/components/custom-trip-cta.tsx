import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

export function CustomTripCta() {
  return (
    <section className="border-y border-ink/15 bg-sand py-16 lg:py-24">
      <div className="mx-auto grid max-w-[92rem] gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end lg:px-10">
        <MotionReveal>
          <p className="editorial-label text-coral">Custom trips</p>
          <h2 className="mt-3 max-w-3xl font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-6xl">Have a destination in mind but no time to plan?</h2>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-ink/66">Tell us the group, budget, dates, and vibe. Custom trips are inquiry-only in this version, so there is no payment pressure.</p>
        </MotionReveal>
        <Link href="/custom-trip" className={cn(buttonVariants({ size: 'lg' }), 'shrink-0')}>Start an inquiry <ArrowRight className="h-5 w-5" aria-hidden /></Link>
      </div>
    </section>
  )
}
