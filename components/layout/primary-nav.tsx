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
        <Link key={link.href} href={link.href} className="rounded-full px-3 py-2 text-sm font-bold text-ink/78 transition-colors hover:bg-ink/7 hover:text-ink">
          {link.label}
        </Link>
      ))}
    </nav>
  )
}
