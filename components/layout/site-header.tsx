import Link from 'next/link'
import { PrimaryNav } from '@/components/layout/primary-nav'
import { siteConfig } from '@/lib/server/config/site'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-shell/12 bg-pine/92 text-shell shadow-[0_10px_40px_rgb(8_31_26/0.14)] backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-[92rem] items-center justify-between gap-5 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="group flex items-center gap-3 rounded-sm font-display text-[1.55rem] leading-none tracking-[-0.03em] text-shell">
          <span className="grid h-9 w-9 rotate-45 place-items-center border border-coral bg-coral text-white transition-colors group-hover:bg-coral" aria-hidden>
            <span className="-rotate-45 font-body text-[0.68rem] font-black tracking-[0.12em]">GH</span>
          </span>
          <span>{siteConfig.shortName}</span>
        </Link>
        <PrimaryNav className="hidden md:flex" />
        <details className="group relative md:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center border border-shell/25 bg-shell/5 px-4 editorial-label marker:hidden">Menu</summary>
          <div className="absolute right-0 top-12 w-56 border border-shell/14 bg-pine p-2 shadow-2xl">
            <PrimaryNav className="flex-col items-stretch" />
          </div>
        </details>
      </div>
    </header>
  )
}
