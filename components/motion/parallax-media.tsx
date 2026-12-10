'use client'

import { useRef, type ReactNode } from 'react'
import Image from 'next/image'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { cn } from '@/lib/shared/utils/cn'

export function ParallaxMedia({
  src,
  alt,
  priority = false,
  sizes,
  className,
  imageClassName,
  overlayClassName,
  strength = 7,
  kenBurns = false,
  children
}: {
  src: string
  alt: string
  priority?: boolean
  sizes: string
  className?: string
  imageClassName?: string
  overlayClassName?: string
  strength?: number
  kenBurns?: boolean
  children?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const rawY = useTransform(scrollYProgress, [0, 1], [`${-strength}%`, `${strength}%`])
  const y = useSpring(rawY, { stiffness: 90, damping: 28, mass: 0.45 })

  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <motion.div
        aria-hidden={alt === ''}
        className="absolute inset-x-0"
        style={reduceMotion ? { top: 0, bottom: 0 } : { top: `-${strength}%`, bottom: `-${strength}%`, y }}
        {...(kenBurns && !reduceMotion ? { animate: { scale: [1, 1.035, 1] }, transition: { duration: 18, repeat: Infinity, ease: 'easeInOut' as const } } : {})}
      >
        <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className={cn('object-cover', imageClassName)} />
      </motion.div>
      {overlayClassName ? <div className={cn('pointer-events-none absolute inset-0 z-[1]', overlayClassName)} aria-hidden /> : null}
      {children}
    </div>
  )
}
