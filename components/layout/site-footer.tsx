import Link from 'next/link'
import { Mail, MapPin, Phone } from 'lucide-react'
import { siteConfig } from '@/lib/server/config/site'

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/10 bg-pine text-shell">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-2xl font-black">{siteConfig.name}</p>
          <p className="mt-3 max-w-md text-sm leading-6 text-shell/78">{siteConfig.tagline}</p>
        </div>
        <div>
          <h2 className="text-sm font-black uppercase tracking-[0.2em] text-sun">Explore</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link className="hover:text-sun" href="/packages">Travel packages</Link></li>
            <li><Link className="hover:text-sun" href="/rentals">Vacation rentals</Link></li>
            <li><Link className="hover:text-sun" href="/custom-trip">Custom trips</Link></li>
            <li><Link className="hover:text-sun" href="/faq">FAQ and policies</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-black uppercase tracking-[0.2em] text-sun">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm text-shell/82">
            <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0" aria-hidden /><a className="hover:text-sun" href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a></li>
            <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0" aria-hidden /><span>{siteConfig.supportPhone}</span></li>
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden /><span>{siteConfig.addressLine}</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-shell/15 py-5 text-center text-xs text-shell/60">© {new Date().getFullYear()} {siteConfig.name}. Transparent pricing. Secure Stripe checkout.</div>
    </footer>
  )
}
