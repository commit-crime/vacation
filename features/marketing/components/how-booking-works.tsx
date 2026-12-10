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
    <section className="bg-sand py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">How booking works</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">Simple for travelers. Careful behind the scenes.</h2>
        </MotionReveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <MotionReveal key={step.title} delay={index * 0.08} className="rounded-[2rem] border border-ink/10 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-pine text-shell">
                <step.icon className="h-6 w-6" aria-hidden />
              </div>
              <h3 className="mt-5 font-display text-2xl font-black text-ink">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink/70">{step.body}</p>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
