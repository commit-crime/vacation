import Link from 'next/link'
import { PrimaryNav } from '@/components/layout/primary-nav'
import { siteConfig } from '@/lib/server/config/site'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-pine/88 text-shell shadow-[0_14px_48px_rgb(13_45_63/0.18)] backdrop-blur-2xl">
      <div className="mx-auto flex h-18 max-w-[92rem] items-center justify-between gap-5 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="group flex items-center gap-3 rounded-full font-display text-[1.48rem] leading-none tracking-[-0.025em] text-shell">
          <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-sun/30 bg-[linear-gradient(135deg,#df7045,#a93e2a)] text-white shadow-[0_10px_28px_rgb(207_86_55/0.26)] transition-transform duration-300 group-hover:scale-105" aria-hidden>
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(255_255_255/0.34),transparent_42%)]" />
            <span className="relative font-body text-[0.66rem] font-black tracking-[0.13em]">GH</span>
          </span>
          <span>{siteConfig.shortName}</span>
        </Link>
        <PrimaryNav className="hidden md:flex" />
        <details className="group relative md:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center rounded-full border border-shell/18 bg-shell/7 px-4 editorial-label transition hover:bg-shell/12 marker:hidden">Menu</summary>
          <div className="absolute right-0 top-12 w-60 rounded-3xl border border-shell/14 bg-pine/98 p-2 shadow-2xl backdrop-blur-xl">
            <PrimaryNav className="flex-col items-stretch" />
          </div>
        </details>
      </div>
    </header>
  )
}
