import type { Metadata } from 'next'
import { Compass, MessagesSquare, Wallet } from 'lucide-react'
import { ParallaxMedia } from '@/components/motion/parallax-media'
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
    <main id="main-content" className="texture-grain bg-shell">
      <section className="mx-auto grid max-w-[92rem] gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[0.82fr_1fr] lg:px-10 lg:py-20">
        <MotionReveal>
          <div className="border-b border-ink/16 pb-8">
            <p className="editorial-label text-coral">Custom trip inquiry</p>
            <h1 className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.055em] text-ink sm:text-7xl">Your destination. <em className="display-italic text-coral">Our planning brain.</em></h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-ink/70">Use this form when none of the fixed packages or rentals quite fit. The more specific you are, the more useful the first reply will be.</p>
          </div>
          <div className="divide-y divide-ink/14">
            {expectations.map((item, index) => (
              <div key={item.title} className="grid gap-4 py-6 sm:grid-cols-[3rem_1fr]">
                <div className="flex items-start justify-between sm:block">
                  <span className="font-display text-5xl italic leading-none text-coral/28">0{index + 1}</span>
                  <item.icon className="mt-3 h-5 w-5 text-pine" aria-hidden />
                </div>
                <div>
                  <h2 className="font-display text-3xl leading-none tracking-[-0.03em] text-ink">{item.title}</h2>
                  <p className="mt-2 max-w-md text-sm leading-7 text-ink/65">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-9 grid grid-cols-2 gap-4">
            <ParallaxMedia src="/media/rentals/beach-house-hero.jpg" alt="A bright group-friendly beach house with a pool" sizes="(min-width: 1024px) 20vw, 45vw" strength={7} className="aspect-[4/3] border border-ink/14" overlayClassName="bg-gradient-to-t from-ink/20 to-transparent" />
            <ParallaxMedia src="/media/rentals/alpine-loft-hero.jpg" alt="A glowing alpine cabin beside snowy trees" sizes="(min-width: 1024px) 20vw, 45vw" strength={9} className="aspect-[4/3] translate-y-5 border border-ink/14" overlayClassName="bg-gradient-to-t from-ink/20 to-transparent" />
          </div>
        </MotionReveal>
        <MotionReveal delay={0.1} className="lg:pt-8">
          <CustomTripForm />
        </MotionReveal>
      </section>
    </main>
  )
}
