'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { notifyAuthChanged } from '@/features/auth/lib/auth-events'

export function LogoutButton() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function logout() {
    setPending(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Log out failed. Please try again.')
      notifyAuthChanged()
      router.push('/')
      router.refresh()
    } catch {
      setError('Log out failed. Please try again.')
      setPending(false)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" onClick={logout} disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogOut className="h-4 w-4" aria-hidden />}
        Log out
      </Button>
      {error ? <span role="alert" className="text-sm font-bold text-[#a63c26]">{error}</span> : null}
    </span>
  )
}
