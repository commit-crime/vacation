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
    <main id="main-content" className="bg-shell">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <MotionReveal className="max-w-3xl">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Vacation rentals</p>
          <h1 className="mt-3 font-display text-5xl font-black leading-none tracking-tight text-ink sm:text-6xl">Choose the dates. Keep the whole place.</h1>
          <p className="mt-5 text-lg leading-8 text-ink/70">Each rental is one private unit with simple flat nightly pricing, clear stay rules, and overlap protection enforced server-side.</p>
        </MotionReveal>
        <div className="mt-10"><OfferingGrid offerings={offerings} priorityCount={1} /></div>
      </section>
      <TestimonialsSection />
    </main>
  )
}
