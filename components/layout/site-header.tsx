import Link from 'next/link'
import { Compass } from 'lucide-react'
import { PrimaryNav } from '@/components/layout/primary-nav'
import { siteConfig } from '@/lib/server/config/site'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-shell/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 rounded-full font-display text-xl font-black tracking-tight text-pine">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-coral text-white" aria-hidden>
            <Compass className="h-5 w-5" />
          </span>
          <span>{siteConfig.shortName}</span>
        </Link>
        <PrimaryNav className="hidden md:flex" />
        <details className="relative md:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center rounded-full border border-ink/20 px-4 text-sm font-bold marker:hidden">Menu</summary>
          <div className="absolute right-0 top-12 w-52 rounded-2xl border border-ink/10 bg-white p-2 shadow-xl">
            <PrimaryNav className="flex-col items-stretch" />
          </div>
        </details>
      </div>
    </header>
  )
}
