'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, LogIn, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { notifyAuthChanged } from '@/features/auth/lib/auth-events'
import type { SafeUser } from '@/lib/shared/types/store'

type AuthResponse = {
  user?: SafeUser
  error?: { message?: string }
}

export function AuthForm({ mode, nextPath }: { mode: 'login' | 'signup'; nextPath: string }) {
  const router = useRouter()
  const isSignup = mode === 'signup'
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    const formData = new FormData(event.currentTarget)
    const payload = {
      ...(isSignup ? { name: String(formData.get('name') ?? '') } : {}),
      email: String(formData.get('email') ?? ''),
      password: String(formData.get('password') ?? '')
    }

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const body = (await response.json()) as AuthResponse
      if (!response.ok || !body.user) throw new Error(body.error?.message ?? 'Authentication failed. Please try again.')
      notifyAuthChanged()
      router.replace(nextPath)
      router.refresh()
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Authentication failed. Please try again.')
      setPending(false)
    }
  }

  const alternatePath = `${isSignup ? '/login' : '/signup'}?next=${encodeURIComponent(nextPath)}`

  return (
    <div className="relative mx-auto max-w-xl overflow-hidden premium-card p-6 sm:p-8">
      <div className="ambient-orb right-[-5rem] top-[-6rem] h-52 w-52 bg-sun/35" aria-hidden />
      <span className="relative grid h-12 w-12 place-items-center rounded-full bg-coral/10 text-coral">
        {isSignup ? <UserPlus className="h-6 w-6" aria-hidden /> : <LogIn className="h-6 w-6" aria-hidden />}
      </span>
      <p className="editorial-label mt-5 text-coral">{isSignup ? 'Create your account' : 'Welcome back'}</p>
      <h1 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.04em] text-ink sm:text-6xl">{isSignup ? 'Keep your orders in one place.' : 'Log in to your account.'}</h1>
      <p className="mt-4 text-sm leading-6 text-ink/66">
        {isSignup
          ? 'Accounts are optional for checkout. Creating one lets you track orders placed while signed in, and verified email addresses can also see matching guest orders.'
          : 'Access your order history or continue checkout with your account attached.'}
      </p>

      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate={false}>
        {isSignup ? (
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" required minLength={2} maxLength={120} />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} required minLength={isSignup ? 10 : 1} maxLength={128} />
          {isSignup ? <p className="text-xs leading-5 text-ink/58">Use at least 10 characters, including one letter and one number.</p> : null}
        </div>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : isSignup ? <UserPlus className="h-5 w-5" aria-hidden /> : <LogIn className="h-5 w-5" aria-hidden />}
          {isSignup ? 'Create account' : 'Log in'}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink/65">
        {isSignup ? 'Already have an account?' : 'Need an account?'}{' '}
        <Link href={alternatePath} className="font-bold text-pine underline decoration-coral/50 underline-offset-4 hover:text-coral">{isSignup ? 'Log in' : 'Sign up'}</Link>
      </p>
    </div>
  )
}
