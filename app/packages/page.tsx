import type { Metadata } from 'next'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { OfferingGrid } from '@/features/marketing/components/offering-grid'
import { TestimonialsSection } from '@/features/marketing/components/testimonials-section'
import { packageOfferings } from '@/lib/server/config/offerings'

export const metadata: Metadata = {
  title: 'Travel packages',
  description: 'Fixed-date, capacity-limited student travel packages with transparent per-person pricing and secure checkout.',
  alternates: { canonical: '/packages' }
}

export default function PackagesPage() {
  const offerings = packageOfferings()
  return (
    <main id="main-content" className="texture-grain bg-shell">
      <section className="mx-auto max-w-[92rem] px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <MotionReveal className="grid gap-7 border-b border-ink/16 pb-9 lg:grid-cols-[1fr_0.48fr] lg:items-end">
          <div>
            <p className="editorial-label text-coral">Travel packages</p>
            <h1 className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.055em] text-ink sm:text-7xl lg:text-8xl">Pick a departure. <em className="display-italic text-coral">Bring your people.</em></h1>
          </div>
          <p className="max-w-md text-sm leading-7 text-ink/66 lg:justify-self-end">Every package has fixed dates, a clear per-person price, capacity limits, and a cancellation policy shown before checkout.</p>
        </MotionReveal>
        <div className="mt-12"><OfferingGrid offerings={offerings} priorityCount={1} /></div>
      </section>
      <TestimonialsSection />
    </main>
  )
}
