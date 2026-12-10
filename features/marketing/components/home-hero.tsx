import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

export function HomeHero() {
  return (
    <section className="relative overflow-hidden bg-shell">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:px-8 lg:pb-24 lg:pt-16">
        <MotionReveal>
          <p className="inline-flex items-center gap-2 rounded-full border border-coral/30 bg-white px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-coral">
            <Sparkles className="h-4 w-4" aria-hidden /> Built for unforgettable breaks
          </p>
          <h1 className="mt-6 font-display text-5xl font-black leading-[0.96] tracking-tight text-ink sm:text-6xl lg:text-7xl">
            Trips that feel big. Planning that feels easy.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-ink/72">
            Curated student travel packages and group-ready vacation rentals with transparent pricing, real availability, secure Stripe checkout, and no accounts required.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/packages" className={cn(buttonVariants({ size: 'lg' }))}>Explore packages <ArrowRight className="h-5 w-5" aria-hidden /></Link>
            <Link href="/rentals" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>Browse rentals</Link>
          </div>
          <div className="mt-8 flex items-center gap-3 text-sm font-bold text-pine">
            <ShieldCheck className="h-5 w-5" aria-hidden />
            Full-payment secure checkout with clear cancellation terms before you pay.
          </div>
        </MotionReveal>
        <MotionReveal delay={0.12} className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] shadow-2xl sm:aspect-[5/4] lg:aspect-[4/5]">
            <Image src="/media/brand/hero-home.png" alt="A warm coastal mountain landscape at golden hour" fill priority sizes="(min-width: 1024px) 48vw, 100vw" className="object-cover" />
          </div>
          <div className="absolute -bottom-5 left-5 max-w-xs rounded-3xl border border-ink/10 bg-white p-5 shadow-xl">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-moss">This season</p>
            <p className="mt-2 font-display text-2xl font-black text-ink">Cancun, Iceland, Gulf Shores, Breckenridge</p>
          </div>
        </MotionReveal>
      </div>
    </section>
  )
}
