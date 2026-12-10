import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { CustomTripCta } from '@/features/marketing/components/custom-trip-cta'
import { HomeHero } from '@/features/marketing/components/home-hero'
import { HowBookingWorks } from '@/features/marketing/components/how-booking-works'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { OfferingGrid } from '@/features/marketing/components/offering-grid'
import { TestimonialsSection } from '@/features/marketing/components/testimonials-section'
import { packageOfferings, rentalOfferings } from '@/lib/server/config/offerings'
import { cn } from '@/lib/shared/utils/cn'

export const metadata: Metadata = {
  title: 'Curated student trips and vacation rentals',
  description: 'Book curated college travel packages and vacation rentals with transparent pricing, real availability, and secure Stripe checkout.',
  alternates: { canonical: '/' }
}

export default function HomePage() {
  const packages = packageOfferings().slice(0, 3)
  const rentals = rentalOfferings().slice(0, 3)

  return (
    <main id="main-content">
      <HomeHero />
      <section className="bg-white py-16 lg:py-24" aria-labelledby="featured-packages">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MotionReveal className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Fixed-date packages</p>
              <h2 id="featured-packages" className="mt-3 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">Big trips, already thought through.</h2>
            </div>
            <Link href="/packages" className="inline-flex items-center gap-2 font-black text-pine hover:text-coral">View all packages <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </MotionReveal>
          <div className="mt-10"><OfferingGrid offerings={packages} priorityCount={1} /></div>
        </div>
      </section>
      <section className="bg-shell py-16 lg:py-24" aria-labelledby="featured-rentals">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MotionReveal className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Vacation rentals</p>
              <h2 id="featured-rentals" className="mt-3 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">A home base for the whole crew.</h2>
            </div>
            <Link href="/rentals" className="inline-flex items-center gap-2 font-black text-pine hover:text-coral">View all rentals <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </MotionReveal>
          <div className="mt-10"><OfferingGrid offerings={rentals} /></div>
        </div>
      </section>
      <HowBookingWorks />
      <TestimonialsSection />
      <CustomTripCta />
      <section className="bg-shell py-16 text-center">
        <p className="mx-auto max-w-2xl px-4 font-display text-3xl font-black text-ink">Ready when you are — browse transparent trips, check live availability, and book without creating an account.</p>
        <Link href="/packages" className={cn(buttonVariants({ size: 'lg' }), 'mt-7')}>Start exploring</Link>
      </section>
    </main>
  )
}
