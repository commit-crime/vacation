import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { EditorialInterlude } from '@/features/marketing/components/editorial-interlude'
import { DestinationTicker } from '@/features/marketing/components/destination-ticker'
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

function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href: string; linkLabel: string }) {
  return (
    <MotionReveal className="flex flex-col justify-between gap-5 border-b border-ink/16 pb-7 sm:flex-row sm:items-end">
      <div>
        <p className="editorial-label text-coral">{eyebrow}</p>
        <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-6xl">{title}</h2>
      </div>
      <Link href={href} className="link-underline inline-flex items-center gap-2 text-[0.74rem] font-extrabold uppercase tracking-[0.16em] text-pine hover:text-coral">
        {linkLabel} <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </MotionReveal>
  )
}

export default function HomePage() {
  const packages = packageOfferings().slice(0, 3)
  const rentals = rentalOfferings().slice(0, 3)

  return (
    <main id="main-content">
      <HomeHero />
      <DestinationTicker />
      <EditorialInterlude />
      <section className="bg-shell py-16 lg:py-24" aria-labelledby="featured-packages">
        <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
          <SectionHeading eyebrow="Fixed-date packages" title="Big trips, already thought through." href="/packages" linkLabel="View all packages" />
          <div className="mt-12"><OfferingGrid offerings={packages} priorityCount={1} /></div>
        </div>
      </section>
      <section className="border-y border-ink/12 bg-[#ece3d1] py-16 lg:py-24" aria-labelledby="featured-rentals">
        <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
          <SectionHeading eyebrow="Vacation rentals" title="A home base for the whole crew." href="/rentals" linkLabel="View all rentals" />
          <div className="mt-12"><OfferingGrid offerings={rentals} /></div>
        </div>
      </section>
      <HowBookingWorks />
      <TestimonialsSection />
      <CustomTripCta />
      <section className="texture-grain bg-shell py-18 text-center lg:py-24">
        <div className="mx-auto max-w-4xl px-4">
          <p className="editorial-label text-coral">Ready when you are</p>
          <p className="mt-4 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-6xl">Browse transparent trips, check live availability, and book without creating an account.</p>
          <Link href="/packages" className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}>Start exploring</Link>
        </div>
      </section>
    </main>
  )
}
