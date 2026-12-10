import Link from 'next/link'
import { cn } from '@/lib/shared/utils/cn'

const links = [
  { href: '/', label: 'Home' },
  { href: '/packages', label: 'Packages' },
  { href: '/rentals', label: 'Rentals' },
  { href: '/custom-trip', label: 'Custom trip' },
  { href: '/faq', label: 'FAQ' }
]

export function PrimaryNav({ className }: { className?: string }) {
  return (
    <nav aria-label="Primary" className={cn('flex items-center gap-1', className)}>
      {links.map((link) => (
        <Link key={link.href} href={link.href} className="link-underline px-3 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.18em] text-shell/66 transition-colors hover:bg-shell/7 hover:text-sun">
          {link.label}
        </Link>
      ))}
    </nav>
  )
}
