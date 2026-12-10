import { Quote } from 'lucide-react'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { siteConfig } from '@/lib/server/config/site'

export function TestimonialsSection() {
  return (
    <section className="bg-shell py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Traveler notes</p>
          <h2 className="mt-3 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">Proof that planning can feel calm.</h2>
        </MotionReveal>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {siteConfig.socialProof.map((testimonial, index) => (
            <MotionReveal key={testimonial.name} delay={index * 0.08} className="rounded-[2rem] bg-pine p-6 text-shell shadow-sm">
              <Quote className="h-8 w-8 text-sun" aria-hidden />
              <blockquote className="mt-5 font-display text-2xl font-bold leading-snug">“{testimonial.quote}”</blockquote>
              <p className="mt-5 text-sm font-bold text-shell/80">{testimonial.name} · {testimonial.detail}</p>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
