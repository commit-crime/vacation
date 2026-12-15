import Link from 'next/link'
import { Mail, MapPin, Phone } from 'lucide-react'
import { siteConfig } from '@/lib/server/config/site'

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-pine text-shell">
      <div className="ambient-orb right-[-8rem] top-[-8rem] h-72 w-72 bg-coral/35" aria-hidden />
      <div className="mx-auto max-w-[92rem] px-4 pb-8 pt-16 sm:px-6 lg:px-10 lg:pt-20">
        <div className="grid gap-12 border-b border-shell/12 pb-12 lg:grid-cols-[1.35fr_0.65fr_0.75fr]">
          <div>
            <p className="editorial-label text-sun">{siteConfig.name}</p>
            <p className="mt-4 max-w-xl font-display text-5xl leading-[0.94] tracking-[-0.035em] sm:text-6xl">Useful goods. Clear prices. Secure checkout.</p>
            <p className="mt-5 max-w-md text-sm leading-7 text-shell/70">{siteConfig.tagline}</p>
          </div>
          <div>
            <h2 className="editorial-label text-shell/50">Store</h2>
            <ul className="mt-5 space-y-3 text-sm font-bold">
              <li><Link className="link-underline text-shell/76 hover:text-sun" href="/shop">Shop products</Link></li>
              <li><Link className="link-underline text-shell/76 hover:text-sun" href="/cart">Cart</Link></li>
              <li><Link className="link-underline text-shell/76 hover:text-sun" href="/account/orders">Order history</Link></li>
              <li><Link className="link-underline text-shell/76 hover:text-sun" href="/faq">FAQ and policies</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="editorial-label text-shell/50">Contact</h2>
            <ul className="mt-5 space-y-4 text-sm text-shell/76">
              <li className="flex gap-3"><Mail className="h-4 w-4 shrink-0 text-sun" aria-hidden /><a className="link-underline hover:text-sun" href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a></li>
              <li className="flex gap-3"><Phone className="h-4 w-4 shrink-0 text-sun" aria-hidden /><span>{siteConfig.supportPhone}</span></li>
              <li className="flex gap-3"><MapPin className="h-4 w-4 shrink-0 text-sun" aria-hidden /><span>{siteConfig.addressLine}</span></li>
            </ul>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-3 py-6 text-[0.66rem] font-bold uppercase tracking-[0.18em] text-shell/45 sm:flex-row">
          <p>© {new Date().getFullYear()} {siteConfig.name}</p>
          <p>Transparent pricing · secure Stripe checkout</p>
        </div>
      </div>
    </footer>
  )
}
