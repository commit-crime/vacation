'use client'

import { motion, useReducedMotion } from 'framer-motion'

const lines = [
  { text: 'Trips that feel', accent: false, small: false },
  { text: 'big.', accent: true, small: false },
  { text: 'Planning that feels easy.', accent: false, small: true }
]

export function HeroTitle() {
  const reduceMotion = useReducedMotion()
  return (
    <h1 className="max-w-6xl font-display text-[clamp(4.4rem,10.8vw,12rem)] leading-[0.76] tracking-[-0.045em] text-shell">
      <span className="sr-only">Trips that feel big. Planning that feels easy.</span>
      {lines.map((line, index) => (
        <span key={line.text} aria-hidden className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className={line.accent ? 'display-italic block text-coral' : line.small ? 'block text-[0.47em] leading-[0.9] tracking-[-0.025em] text-shell/88' : 'block'}
            initial={reduceMotion ? false : { y: '112%', rotate: 1.5 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 0.95, delay: 0.16 + index * 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            {line.text}
          </motion.span>
        </span>
      ))}
    </h1>
  )
}
