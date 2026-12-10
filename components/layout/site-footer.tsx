import Link from 'next/link'
import { Mail, MapPin, Phone } from 'lucide-react'
import { siteConfig } from '@/lib/server/config/site'

export function SiteFooter() {
  return (
    <footer className="contour-lines overflow-hidden bg-pine text-shell">
      <div className="mx-auto max-w-[92rem] px-4 pb-8 pt-16 sm:px-6 lg:px-10 lg:pt-20">
        <div className="grid gap-12 border-b border-shell/15 pb-12 lg:grid-cols-[1.35fr_0.65fr_0.75fr]">
          <div>
            <p className="editorial-label text-sun">Golden Hour Travel Co.</p>
            <p className="mt-4 max-w-xl font-display text-5xl leading-[0.92] tracking-[-0.04em] sm:text-6xl">Small groups. Real places. No account required.</p>
            <p className="mt-5 max-w-md text-sm leading-7 text-shell/72">{siteConfig.tagline}</p>
          </div>
          <div>
            <h2 className="editorial-label text-shell/55">Explore</h2>
            <ul className="mt-5 space-y-3 text-sm font-bold">
              <li><Link className="link-underline hover:text-sun" href="/packages">Travel packages</Link></li>
              <li><Link className="link-underline hover:text-sun" href="/rentals">Vacation rentals</Link></li>
              <li><Link className="link-underline hover:text-sun" href="/custom-trip">Custom trips</Link></li>
              <li><Link className="link-underline hover:text-sun" href="/faq">FAQ and policies</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="editorial-label text-shell/55">Contact</h2>
            <ul className="mt-5 space-y-4 text-sm text-shell/78">
              <li className="flex gap-3"><Mail className="h-4 w-4 shrink-0 text-sun" aria-hidden /><a className="link-underline hover:text-sun" href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a></li>
              <li className="flex gap-3"><Phone className="h-4 w-4 shrink-0 text-sun" aria-hidden /><span>{siteConfig.supportPhone}</span></li>
              <li className="flex gap-3"><MapPin className="h-4 w-4 shrink-0 text-sun" aria-hidden /><span>{siteConfig.addressLine}</span></li>
            </ul>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-3 py-6 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-shell/48 sm:flex-row">
          <p>© {new Date().getFullYear()} {siteConfig.name}</p>
          <p>Transparent pricing · secure Stripe checkout</p>
        </div>
      </div>
    </footer>
  )
}
