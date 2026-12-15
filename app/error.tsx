'use client'

import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.2em] text-coral">Something went wrong</p>
      <h1 className="mt-3 font-display text-5xl tracking-[-0.03em] text-ink sm:text-6xl">The store hit an unexpected snag.</h1>
      <p className="mx-auto mt-4 max-w-xl text-ink/70">Please try again. If the problem continues, contact support.</p>
      <Button size="lg" className="mt-8" onClick={reset}>Try again</Button>
    </main>
  )
}
