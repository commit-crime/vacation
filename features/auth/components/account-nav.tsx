'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserRound } from 'lucide-react'
import { AUTH_CHANGED_EVENT } from '@/features/auth/lib/auth-events'
import type { SafeUser } from '@/lib/shared/types/store'

export function AccountNav() {
  const pathname = usePathname()
  const [user, setUser] = useState<SafeUser | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const response = await fetch('/api/auth/session', { cache: 'no-store' })
        const body = (await response.json()) as { user?: SafeUser | null }
        if (!cancelled) setUser(body.user ?? null)
      } catch {
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    load()
    function onAuthChanged() {
      load()
    }
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged)
    return () => {
      cancelled = true
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged)
    }
  }, [pathname])

  if (!loaded || !user) {
    return (
      <span className="flex items-center gap-1">
        <Link href="/login" className="rounded-full px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-shell/66 transition-all hover:bg-shell/9 hover:text-shell">Log in</Link>
        <Link href="/signup" className="ml-1 hidden rounded-full border border-sun/35 bg-sun/10 px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-sun transition-all hover:border-sun hover:bg-sun hover:text-pine sm:inline-flex">Sign up</Link>
      </span>
    )
  }

  return (
    <span className="flex items-center gap-1">
      {user.role === 'admin' ? (
        <Link href="/admin" className="rounded-full px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-shell/66 transition-all hover:bg-shell/9 hover:text-shell">Admin</Link>
      ) : null}
      <Link href="/account" className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.17em] text-shell/66 transition-all hover:bg-shell/9 hover:text-shell">
        <UserRound className="h-4 w-4" aria-hidden /> Account
      </Link>
    </span>
  )
}
