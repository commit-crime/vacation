import type { Metadata } from 'next'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { OfferingGrid } from '@/features/marketing/components/offering-grid'
import { TestimonialsSection } from '@/features/marketing/components/testimonials-section'
import { rentalOfferings } from '@/lib/server/config/offerings'

export const metadata: Metadata = {
  title: 'Vacation rentals',
  description: 'Simple group-friendly vacation rentals with date-range availability, transparent nightly pricing, and secure checkout.',
  alternates: { canonical: '/rentals' }
}

export default function RentalsPage() {
  const offerings = rentalOfferings()
  return (
    <main id="main-content" className="texture-grain bg-shell">
      <section className="mx-auto max-w-[92rem] px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <MotionReveal className="grid gap-7 border-b border-ink/16 pb-9 lg:grid-cols-[1fr_0.48fr] lg:items-end">
          <div>
            <p className="editorial-label text-coral">Vacation rentals</p>
            <h1 className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.055em] text-ink sm:text-7xl lg:text-8xl">Choose the dates. <em className="display-italic text-coral">Keep the whole place.</em></h1>
          </div>
          <p className="max-w-md text-sm leading-7 text-ink/66 lg:justify-self-end">Each rental is one private unit with simple flat nightly pricing, clear stay rules, and overlap protection enforced server-side.</p>
        </MotionReveal>
        <div className="mt-12"><OfferingGrid offerings={offerings} priorityCount={1} /></div>
      </section>
      <TestimonialsSection />
    </main>
  )
}
