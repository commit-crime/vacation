import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { siteConfig } from '@/lib/server/config/site'

export function TestimonialsSection() {
  return (
    <section className="texture-grain bg-shell py-16 lg:py-24">
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
        <MotionReveal className="flex flex-col justify-between gap-5 border-b border-ink/16 pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="editorial-label text-coral">Traveler notes</p>
            <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-6xl">Proof that planning can feel calm.</h2>
          </div>
          <p className="max-w-sm text-sm leading-7 text-ink/62">Short notes from travelers who wanted the trip to feel effortless, not improvised.</p>
        </MotionReveal>
        <div className="grid gap-x-8 lg:grid-cols-3">
          {siteConfig.socialProof.map((testimonial, index) => (
            <MotionReveal key={testimonial.name} delay={index * 0.08} className="border-b border-ink/16 py-8 lg:py-10">
              <span className="font-display text-7xl italic leading-none text-coral/28" aria-hidden>“</span>
              <blockquote className="-mt-5 font-display text-3xl leading-[1.05] tracking-[-0.03em] text-ink">{testimonial.quote}</blockquote>
              <p className="mt-6 editorial-label text-moss">{testimonial.name} · {testimonial.detail}</p>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
