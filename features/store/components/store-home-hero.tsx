'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, ShieldCheck } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { buttonVariants } from '@/components/ui/button'
import { AnimatedRoute } from '@/features/marketing/components/animated-route'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

const slides = [
  {
    src: '/media/brand/hero-home.jpg',
    alt: 'Golden sunlight over a quiet turquoise beach',
    label: 'Golden hour coast'
  },
  {
    src: '/media/packages/cancun-hero.jpg',
    alt: 'Palm trees and white sand beside bright blue water',
    label: 'Beach-ready essentials'
  },
  {
    src: '/media/rentals/beach-house-hero.jpg',
    alt: 'A bright coastal house with a pool and palm trees',
    label: 'Weekend escape goods'
  }
]

const titleLines = [
  { text: 'Fewer things.', accent: false, small: false },
  { text: 'Better chosen.', accent: true, small: false },
  { text: 'Checkout without friction.', accent: false, small: true }
]

const assurances = ['Real inventory', 'Stripe checkout', 'Guest ordering']

export function StoreHomeHero() {
  const ref = useRef<HTMLElement>(null)
  const reduceMotion = useReducedMotion()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const rawY = useTransform(scrollYProgress, [0, 1], ['0%', '9%'])
  const y = useSpring(rawY, { stiffness: 90, damping: 28, mass: 0.45 })

  useEffect(() => {
    if (reduceMotion || paused) return
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % slides.length), 6500)
    return () => window.clearTimeout(timer)
  }, [active, paused, reduceMotion])

  function showSlide(index: number) {
    setActive((index + slides.length) % slides.length)
  }

  return (
    <section ref={ref} className="relative min-h-[calc(100svh-4.5rem)] overflow-hidden bg-pine text-shell" aria-label="Golden Hour Goods introduction">
      <motion.div className="absolute inset-x-0 z-0" style={reduceMotion ? { top: 0, bottom: 0 } : { top: '-9%', bottom: '-9%', y }}>
        {slides.map((slide, index) => (
          <motion.div
            key={slide.src}
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: active === index ? 1 : 0, scale: active === index && !reduceMotion ? 1.035 : 1 }}
            transition={{ duration: reduceMotion ? 0 : 1.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <Image src={slide.src} alt={index === active ? slide.alt : ''} fill priority={index === 0} sizes="100vw" className="object-cover" />
          </motion.div>
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(90deg,rgb(15_48_67/0.94)_0%,rgb(15_48_67/0.72)_35%,rgb(15_48_67/0.22)_68%,rgb(15_48_67/0.5)_100%),linear-gradient(0deg,rgb(15_48_67/0.84)_0%,transparent_44%)]" aria-hidden />

      <div className="relative z-10 mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-[96rem] flex-col px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-5 pt-7">
          <p className="editorial-label text-sun">Useful goods for bright everyday rituals</p>
          <span className="h-px flex-1 bg-shell/24" aria-hidden />
          <p className="hidden font-display text-xl italic text-shell/62 sm:block">vol. 01</p>
        </div>

        <div className="grid flex-1 gap-10 py-10 lg:grid-cols-[1fr_20rem] lg:items-end lg:py-14">
          <div>
            <h1 className="max-w-6xl font-display text-[clamp(4.2rem,10vw,11rem)] leading-[0.78] tracking-[-0.045em] text-shell">
              <span className="sr-only">Fewer things. Better chosen. Checkout without friction.</span>
              {titleLines.map((line, index) => (
                <span key={line.text} aria-hidden className="block overflow-hidden pb-[0.06em]">
                  <motion.span
                    className={line.accent ? 'display-italic block text-coral' : line.small ? 'block text-[0.45em] leading-[0.92] tracking-[-0.025em] text-shell/88' : 'block'}
                    initial={reduceMotion ? false : { y: '112%', rotate: 1.5 }}
                    animate={{ y: '0%', rotate: 0 }}
                    transition={{ duration: 0.95, delay: 0.16 + index * 0.12, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {line.text}
                  </motion.span>
                </span>
              ))}
            </h1>
            <MotionReveal delay={0.55} className="mt-8 max-w-2xl">
              <p className="text-lg leading-8 text-shell/80 sm:text-xl sm:leading-9">
                A tightly edited store for practical everyday goods, with transparent pricing, server-verified inventory, secure Stripe checkout, and no account required.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/shop" className={cn(buttonVariants({ size: 'lg' }), 'group')}>Shop the catalog <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
                <Link href="/signup" className={cn(buttonVariants({ variant: 'inverse', size: 'lg' }))}>Create an account</Link>
              </div>
            </MotionReveal>
          </div>

          <MotionReveal delay={0.75} className="hidden border-l border-shell/22 pl-7 lg:block">
            <AnimatedRoute />
            <div className="mt-5 space-y-5">
              {assurances.map((item, index) => (
                <div key={item} className="flex items-center gap-4">
                  <span className="font-display text-4xl italic leading-none text-shell/28">0{index + 1}</span>
                  <span className="editorial-label text-shell/70">{item}</span>
                </div>
              ))}
            </div>
          </MotionReveal>
        </div>

        <MotionReveal delay={0.78} className="flex flex-col gap-4 border-t border-shell/22 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3 text-sm font-bold leading-6 text-shell/78">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden />
            <span className="max-w-xl">Inventory is rechecked before payment and card details never touch this store.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 lg:justify-end" aria-roledescription="carousel" aria-label="Homepage lifestyle imagery">
            <p className="editorial-label min-w-40 text-shell/58">{slides[active]?.label}</p>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Previous image" onClick={() => showSlide(active - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-shell/24 bg-shell/8 text-shell transition hover:bg-shell hover:text-pine">
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              {slides.map((slide, index) => (
                <button key={slide.src} type="button" aria-label={`Show ${slide.label}`} aria-current={active === index} onClick={() => showSlide(index)} className={cn('h-2.5 rounded-full transition-all', active === index ? 'w-8 bg-sun' : 'w-2.5 bg-shell/38 hover:bg-shell/70')} />
              ))}
              <button type="button" aria-label="Next image" onClick={() => showSlide(active + 1)} className="grid h-9 w-9 place-items-center rounded-full border border-shell/24 bg-shell/8 text-shell transition hover:bg-shell hover:text-pine">
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" aria-label={paused ? 'Resume image carousel' : 'Pause image carousel'} aria-pressed={paused} onClick={() => setPaused((current) => !current)} className="grid h-9 w-9 place-items-center rounded-full border border-shell/24 bg-shell/8 text-shell transition hover:bg-shell hover:text-pine">
                {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </div>
        </MotionReveal>
      </div>
    </section>
  )
}
