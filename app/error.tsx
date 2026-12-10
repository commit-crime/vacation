'use client'

import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" className="bg-shell px-4 py-24 text-center">
      <p className="text-xs font-black uppercase tracking-[0.2em] text-coral">Something went wrong</p>
      <h1 className="mt-3 font-display text-5xl font-black text-ink">We hit an unexpected travel delay.</h1>
      <p className="mx-auto mt-4 max-w-xl text-ink/70">Please try again. If the problem continues, contact support.</p>
      <Button size="lg" className="mt-8" onClick={reset}>Try again</Button>
    </main>
  )
}
