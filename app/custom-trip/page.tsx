import type { Metadata } from 'next'
import { Compass, MessagesSquare, Wallet } from 'lucide-react'
import { CustomTripForm } from '@/features/inquiry/components/custom-trip-form'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'

export const metadata: Metadata = {
  title: 'Plan a custom trip',
  description: 'Tell Golden Hour Travel Co. about your destination, dates, group size, budget, and travel style. Custom trips are inquiry-only.',
  alternates: { canonical: '/custom-trip' }
}

const expectations = [
  { icon: MessagesSquare, title: 'Start with the vibe', body: 'Tell us what your group wants the trip to feel like, not just where it should go.' },
  { icon: Wallet, title: 'Use a real budget', body: 'A practical range helps us recommend options instead of sending a fantasy itinerary.' },
  { icon: Compass, title: 'No instant checkout', body: 'Custom trips are planned manually in this version, so submitting the form never takes payment.' }
]

export default function CustomTripPage() {
  return (
    <main id="main-content" className="bg-shell">
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-20">
        <MotionReveal>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Custom trip inquiry</p>
          <h1 className="mt-3 font-display text-5xl font-black leading-none tracking-tight text-ink sm:text-6xl">Your destination. Our planning brain.</h1>
          <p className="mt-5 text-lg leading-8 text-ink/70">Use this form when none of the fixed packages or rentals quite fit. The more specific you are, the more useful the first reply will be.</p>
          <div className="mt-8 space-y-4">
            {expectations.map((item) => (
              <div key={item.title} className="flex gap-4 rounded-3xl bg-white p-5 shadow-sm">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-pine"><item.icon className="h-5 w-5" aria-hidden /></div>
                <div>
                  <h2 className="font-bold text-ink">{item.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-ink/65">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </MotionReveal>
        <MotionReveal delay={0.1}>
          <CustomTripForm />
        </MotionReveal>
      </section>
    </main>
  )
}
