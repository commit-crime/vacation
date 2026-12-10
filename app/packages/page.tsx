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
    <main id="main-content" className="bg-shell">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <MotionReveal className="max-w-3xl">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Travel packages</p>
          <h1 className="mt-3 font-display text-5xl font-black leading-none tracking-tight text-ink sm:text-6xl">Pick a departure. Bring your people.</h1>
          <p className="mt-5 text-lg leading-8 text-ink/70">Every package has fixed dates, a clear per-person price, capacity limits, and a cancellation policy shown before checkout.</p>
        </MotionReveal>
        <div className="mt-10"><OfferingGrid offerings={offerings} priorityCount={1} /></div>
      </section>
      <TestimonialsSection />
    </main>
  )
}
