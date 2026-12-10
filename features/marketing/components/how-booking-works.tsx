import { CalendarCheck, CreditCard, MailCheck } from 'lucide-react'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'

const steps = [
  {
    icon: CalendarCheck,
    title: 'Choose real availability',
    body: 'Select a fixed package departure or rental dates. Availability is checked server-side before payment starts.'
  },
  {
    icon: CreditCard,
    title: 'Pay securely in full',
    body: 'Checkout happens on Stripe with card-based payment methods. No account, saved cards, deposits, or hidden pricing logic.'
  },
  {
    icon: MailCheck,
    title: 'Get instant confirmation',
    body: 'Verified payment confirms the reservation and sends your details plus a secure cancellation link by email.'
  }
]

export function HowBookingWorks() {
  return (
    <section className="contour-lines bg-pine py-16 text-shell lg:py-24" aria-labelledby="how-booking-works">
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
        <MotionReveal className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <p className="editorial-label text-sun">How booking works</p>
            <h2 id="how-booking-works" className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em] sm:text-6xl">Simple for travelers. Careful behind the scenes.</h2>
          </div>
          <p className="max-w-2xl text-sm leading-7 text-shell/68 lg:justify-self-end">Every reservation is backed by live inventory checks, secure payment verification, and clear operational guardrails — without turning booking into account administration.</p>
        </MotionReveal>
        <div className="mt-12 grid border-t border-shell/18 md:grid-cols-3">
          {steps.map((step, index) => (
            <MotionReveal key={step.title} delay={index * 0.08} className="border-shell/18 py-8 md:border-l md:px-8 md:py-10 md:first:border-l-0 md:first:pl-0">
              <div className="flex items-center justify-between gap-4">
                <span className="font-display text-6xl italic leading-none text-shell/24">0{index + 1}</span>
                <step.icon className="h-6 w-6 text-sun" aria-hidden />
              </div>
              <h3 className="mt-7 font-display text-3xl leading-none tracking-[-0.03em]">{step.title}</h3>
              <p className="mt-4 text-sm leading-7 text-shell/68">{step.body}</p>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
