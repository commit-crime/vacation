'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { notifyAuthChanged } from '@/features/auth/lib/auth-events'

type DeleteAccountResponse = {
  ok?: boolean
  error?: { message?: string }
}

export function DeleteAccountPanel() {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      const response = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const body = (await response.json()) as DeleteAccountResponse
      if (!response.ok || !body.ok) throw new Error(body.error?.message ?? 'The account could not be deleted. Please try again.')
      notifyAuthChanged()
      router.replace('/')
      router.refresh()
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'The account could not be deleted. Please try again.')
      setPending(false)
    }
  }

  return (
    <section className="mt-5 rounded-[1.5rem] border border-[#a63c26]/24 bg-[#a63c26]/7 p-6 shadow-[0_16px_45px_rgb(16_36_47/0.05)]" aria-labelledby="delete-account-heading">
      <TriangleAlert className="h-8 w-8 text-[#a63c26]" aria-hidden />
      <h2 id="delete-account-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Delete account</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/68">Deleting your account permanently removes your login, saved profile and shipping details, active sessions, and verification tokens. Completed order records are retained by the store for payment, tax, fulfillment, and audit purposes. This cannot be undone.</p>

      {!confirming ? (
        <Button type="button" variant="outline" className="mt-5 border-[#a63c26]/30 text-[#a63c26] hover:border-[#a63c26] hover:bg-[#a63c26] hover:text-white" onClick={() => setConfirming(true)}>
          <Trash2 className="h-4 w-4" aria-hidden /> Delete my account
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 max-w-md space-y-4 rounded-2xl border border-[#a63c26]/18 bg-porcelain/70 p-4">
          <div className="space-y-2">
            <Label htmlFor="delete-account-password">Confirm with your password</Label>
            <Input id="delete-account-password" type="password" autoComplete="current-password" required minLength={1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          {error ? <ErrorMessage>{error}</ErrorMessage> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending || !password}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
              Permanently delete
            </Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => { setConfirming(false); setPassword(''); setError(null) }}>Cancel</Button>
          </div>
        </form>
      )}
    </section>
  )
}
