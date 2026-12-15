'use client'

import { useState } from 'react'
import { Loader2, MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ResendVerificationButton() {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function resend() {
    setPending(true)
    setMessage(null)
    try {
      const response = await fetch('/api/auth/resend-verification', { method: 'POST' })
      const body = (await response.json()) as { error?: { message?: string } }
      if (!response.ok) throw new Error(body.error?.message ?? 'The verification email could not be sent.')
      setMessage('Verification email sent. Check your inbox.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The verification email could not be sent.')
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" size="sm" onClick={resend} disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MailCheck className="h-4 w-4" aria-hidden />}
        Resend verification email
      </Button>
      {message ? <span className="text-sm font-bold text-ink/65">{message}</span> : null}
    </span>
  )
}
