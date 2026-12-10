import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

export function HomeHero() {
  return (
    <section className="texture-grain relative overflow-hidden border-b border-ink/15 bg-shell">
      <div className="mx-auto max-w-[92rem] px-4 pb-14 pt-10 sm:px-6 lg:px-10 lg:pb-20 lg:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
          <MotionReveal>
            <div className="flex items-center gap-4">
              <p className="editorial-label text-coral">Field notes for unforgettable breaks</p>
              <span className="h-px flex-1 bg-ink/18" aria-hidden />
              <p className="hidden font-display text-lg italic text-ink/52 sm:block">vol. 01</p>
            </div>
            <h1 className="mt-8 max-w-5xl font-display text-[clamp(4.2rem,9.6vw,10.5rem)] leading-[0.78] tracking-[-0.042em] text-ink">
              Trips that feel <em className="display-italic mx-[0.055em] text-coral">big.</em>
              <span className="mt-2 block text-[0.54em] leading-[0.9] tracking-[-0.025em] text-pine">Planning that feels easy.</span>
            </h1>
            <div className="mt-8 grid gap-7 border-t border-ink/18 pt-6 md:grid-cols-1">
              <p className="max-w-xl text-lg leading-8 text-ink/70">
                Curated student travel packages and group-ready vacation rentals with transparent pricing, real availability, secure Stripe checkout, and no accounts required.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row ">
                <Link href="/packages" className={cn(buttonVariants({ size: 'lg' }))}>Explore packages <ArrowRight className="h-5 w-5" aria-hidden /></Link>
                <Link href="/rentals" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>Browse rentals</Link>
              </div>
            </div>
          </MotionReveal>

          <MotionReveal delay={0.12} className="relative lg:pb-10">
            <div className="image-mat relative ml-auto max-w-xl rotate-[1.2deg]">
              <div className="media-texture relative aspect-[4/5] overflow-hidden rounded-sm sm:aspect-[5/4] lg:aspect-[4/5]">
                <Image src="/media/brand/hero-home.png" alt="A warm coastal mountain landscape at golden hour" fill priority sizes="(min-width: 1024px) 42vw, 100vw" className="image-fill object-cover" />
              </div>
              <div className="absolute -left-4 bottom-8 max-w-[15rem] border border-ink/15 bg-porcelain p-4 shadow-xl sm:-left-10">
                <p className="editorial-label text-moss">This season</p>
                <p className="mt-2 font-display text-2xl leading-none text-ink">Cancun, Iceland, Gulf Shores, Breckenridge</p>
              </div>
            </div>
            <div className="mt-5 flex items-start gap-3 text-sm font-bold leading-6 text-pine lg:justify-end">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span className="max-w-sm">Full-payment secure checkout with clear cancellation terms before you pay.</span>
            </div>
          </MotionReveal>
        </div>
      </div>
    </section>
  )
}
