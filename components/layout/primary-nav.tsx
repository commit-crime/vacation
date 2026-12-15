import Link from 'next/link'
import { AccountNav } from '@/features/auth/components/account-nav'
import { CartCount } from '@/features/store/components/cart-count'
import { cn } from '@/lib/shared/utils/cn'

const links = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/faq', label: 'FAQ' }
]

export function PrimaryNav({ className }: { className?: string }) {
  return (
    <nav aria-label="Primary" className={cn('flex items-center gap-1', className)}>
      {links.map((link) => (
        <Link key={link.href} href={link.href} className="rounded-full px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-shell/66 transition-all hover:bg-shell/9 hover:text-shell">
          {link.label}
        </Link>
      ))}
      <Link href="/cart" className="rounded-full px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-shell/66 transition-all hover:bg-shell/9 hover:text-shell">
        <CartCount />
      </Link>
      <span className="mx-1 hidden h-6 w-px bg-shell/14 md:block" aria-hidden />
      <AccountNav />
    </nav>
  )
}
