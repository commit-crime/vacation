'use client'

import { motion, useReducedMotion } from 'framer-motion'

export function AnimatedRoute() {
  const reduceMotion = useReducedMotion()
  return (
    <svg viewBox="0 0 420 90" fill="none" aria-hidden className="h-20 w-full max-w-md text-shell/50">
      <motion.path
        d="M5 66C70 15 128 17 183 55C239 94 297 79 337 39C361 15 386 13 415 31"
        stroke="currentColor"
        strokeDasharray="5 9"
        strokeLinecap="round"
        strokeWidth="1.5"
        initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.8, delay: 0.75, ease: 'easeInOut' }}
      />
      <motion.circle
        cx="337"
        cy="39"
        r="4"
        fill="currentColor"
        initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 2.15, duration: 0.35 }}
      />
    </svg>
  )
}
