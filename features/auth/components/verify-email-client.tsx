'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/shared/utils/cn'

export function VerifyEmailClient({ token }: { token?: string | undefined }) {
  const [state, setState] = useState<'ready' | 'pending' | 'verified' | 'error'>(token ? 'ready' : 'error')
  const [message, setMessage] = useState<string | null>(token ? null : 'This verification link is incomplete. Request a new verification email from your account.')

  async function verify() {
    if (!token) return
    setPendingState()
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token })
      })
      const body = (await response.json()) as { error?: { message?: string } }
      if (!response.ok) throw new Error(body.error?.message ?? 'This verification link is invalid or expired.')
      setState('verified')
      setMessage(null)
    } catch (error) {
      setState('error')
      setMessage(error instanceof Error ? error.message : 'This verification link is invalid or expired.')
    }
  }

  function setPendingState() {
    setState('pending')
    setMessage(null)
  }

  return (
    <div className="mx-auto max-w-xl premium-card p-6 text-center sm:p-8">
      {state === 'verified' ? <CheckCircle2 className="mx-auto h-12 w-12 text-pine" aria-hidden /> : state === 'error' ? <XCircle className="mx-auto h-12 w-12 text-[#a63c26]" aria-hidden /> : <MailCheck className="mx-auto h-12 w-12 text-coral" aria-hidden />}
      <h1 className="mt-4 font-display text-5xl leading-[0.9] tracking-[-0.04em] sm:text-6xl text-ink">
        {state === 'verified' ? 'Email verified.' : state === 'error' ? 'Verification needs attention.' : 'Verify your email.'}
      </h1>
      <p className="mt-4 text-sm leading-6 text-ink/66">
        {state === 'verified'
          ? 'Your account email is verified. Eligible guest orders using this email can now appear in your order history.'
          : state === 'error'
            ? message
            : 'For security, verification requires one explicit click after opening the email link.'}
      </p>
      {state === 'ready' ? (
        <Button type="button" size="lg" className="mt-7" onClick={verify}>
          Verify email address
        </Button>
      ) : null}
      {state === 'pending' ? (
        <Button type="button" size="lg" className="mt-7" disabled>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Verifying…
        </Button>
      ) : null}
      {state === 'error' ? (
        <div className="mt-7 flex justify-center gap-3">
          <Link href="/account" className={cn(buttonVariants({ variant: 'outline' }))}>Go to account</Link>
          {token ? <Button type="button" onClick={verify}>Try again</Button> : null}
        </div>
      ) : null}
      {state === 'verified' ? <Link href="/account/orders" className={cn(buttonVariants({ size: 'lg' }), 'mt-7')}>View order history</Link> : null}
    </div>
  )
}
