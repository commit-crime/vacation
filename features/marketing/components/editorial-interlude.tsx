import { ParallaxMedia } from '@/components/motion/parallax-media'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'

const frames = [
  {
    src: '/media/packages/cancun-detail.jpg',
    alt: 'Turquoise water wrapping around a dramatic coastal cove',
    label: 'Water first',
    className: 'lg:translate-y-12'
  },
  {
    src: '/media/packages/iceland-hero.jpg',
    alt: 'Green and violet northern lights over snow',
    label: 'Sky watching',
    className: ''
  },
  {
    src: '/media/rentals/alpine-loft-hero.jpg',
    alt: 'A warm cabin glowing beside a snowy alpine lake',
    label: 'Slow mornings',
    className: 'lg:translate-y-20'
  }
]

export function EditorialInterlude() {
  return (
    <section className="overflow-hidden border-b border-ink/14 bg-shell py-16 lg:py-24" aria-labelledby="golden-hour-standard">
      <div className="mx-auto grid max-w-[92rem] gap-12 px-4 sm:px-6 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:px-10">
        <MotionReveal>
          <p className="editorial-label text-coral">The Golden Hour standard</p>
          <h2 id="golden-hour-standard" className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.052em] text-ink sm:text-7xl">Trips with a point of view.</h2>
          <p className="mt-6 max-w-md text-lg leading-8 text-ink/68">
            Not endless inventory. Not anonymous checkout. A small catalogue of group trips and stays composed around the moments people actually remember.
          </p>
          <div className="mt-9 grid grid-cols-3 border-y border-ink/16 py-5">
            {[
              ['04', 'destinations'],
              ['02', 'ways to book'],
              ['01', 'secure checkout']
            ].map(([number, label]) => (
              <div key={label} className="border-l border-ink/16 pl-4 first:border-l-0 first:pl-0">
                <p className="font-display text-4xl italic leading-none text-coral">{number}</p>
                <p className="mt-2 editorial-label text-moss">{label}</p>
              </div>
            ))}
          </div>
        </MotionReveal>

        <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
          {frames.map((frame, index) => (
            <MotionReveal key={frame.src} delay={index * 0.1} className={frame.className}>
              <figure>
                <ParallaxMedia
                  src={frame.src}
                  alt={frame.alt}
                  sizes="(min-width: 1024px) 25vw, 33vw"
                  strength={8 + index * 2}
                  className="aspect-[3/4.6] border border-ink/14 shadow-[0_26px_80px_rgb(20_33_28/0.15)]"
                  overlayClassName="bg-gradient-to-t from-ink/24 via-transparent to-transparent"
                />
                <figcaption className="mt-3 flex items-center justify-between gap-3 border-t border-ink/16 pt-3">
                  <span className="editorial-label text-moss">{frame.label}</span>
                  <span className="font-display text-xl italic text-coral/70">0{index + 1}</span>
                </figcaption>
              </figure>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
