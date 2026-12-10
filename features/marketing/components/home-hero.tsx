import Link from 'next/link'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { ParallaxMedia } from '@/components/motion/parallax-media'
import { buttonVariants } from '@/components/ui/button'
import { AnimatedRoute } from '@/features/marketing/components/animated-route'
import { HeroTitle } from '@/features/marketing/components/hero-title'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

const assurances = ['Real availability', 'Stripe checkout', 'No accounts']

export function HomeHero() {
  return (
    <section className="relative min-h-[calc(100svh-4.5rem)] overflow-hidden bg-pine text-shell">
      <ParallaxMedia
        src="/media/brand/hero-home.jpg"
        alt="Golden sunlight over a quiet turquoise beach"
        priority
        sizes="100vw"
        strength={5}
        kenBurns
        className="absolute inset-0"
        imageClassName="scale-[1.02]"
        overlayClassName="bg-[linear-gradient(90deg,rgb(8_31_26/0.94)_0%,rgb(8_31_26/0.72)_34%,rgb(8_31_26/0.22)_68%,rgb(8_31_26/0.48)_100%),linear-gradient(0deg,rgb(8_31_26/0.82)_0%,transparent_42%)]"
      />
      <div className="contour-lines pointer-events-none absolute inset-0 opacity-70" aria-hidden />

      <div className="relative z-10 mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-[96rem] flex-col px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-5 pt-7">
          <p className="editorial-label text-sun">Field notes for unforgettable breaks</p>
          <span className="h-px flex-1 bg-shell/24" aria-hidden />
          <p className="hidden font-display text-xl italic text-shell/62 sm:block">vol. 01</p>
        </div>

        <div className="grid flex-1 gap-10 py-10 lg:grid-cols-[1fr_20rem] lg:items-end lg:py-14">
          <div>
            <HeroTitle />
            <MotionReveal delay={0.55} className="mt-8 max-w-2xl">
              <p className="text-lg leading-8 text-shell/78 sm:text-xl sm:leading-9">
                Curated student travel packages and group-ready vacation rentals with transparent pricing, real availability, secure Stripe checkout, and no accounts required.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/packages" className={cn(buttonVariants({ size: 'lg' }), 'group')}>Explore packages <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
                <Link href="/rentals" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'border-shell/35 text-shell hover:border-shell hover:bg-shell hover:text-pine')}>Browse rentals</Link>
              </div>
            </MotionReveal>
          </div>

          <MotionReveal delay={0.75} className="hidden border-l border-shell/22 pl-7 lg:block">
            <AnimatedRoute />
            <div className="mt-5 space-y-5">
              {assurances.map((item, index) => (
                <div key={item} className="flex items-center gap-4">
                  <span className="font-display text-4xl italic leading-none text-shell/28">0{index + 1}</span>
                  <span className="editorial-label text-shell/70">{item}</span>
                </div>
              ))}
            </div>
          </MotionReveal>
        </div>

        <MotionReveal delay={0.78} className="flex flex-col gap-4 border-t border-shell/22 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-sm font-bold leading-6 text-shell/78">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden />
            <span className="max-w-xl">Full-payment secure checkout with clear cancellation terms before you pay.</span>
          </div>
          <div className="flex items-center gap-3 editorial-label text-shell/54">
            <span>Scroll</span>
            <span className="flex h-9 w-5 justify-center rounded-full border border-shell/30 pt-1.5" aria-hidden><span className="scroll-cue-dot h-1.5 w-1.5 rounded-full bg-sun" /></span>
          </div>
        </MotionReveal>
      </div>
    </section>
  )
}
