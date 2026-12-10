'use client'

import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Send } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TurnstileWidget } from '@/features/inquiry/components/turnstile-widget'
import { inquiryRequestSchema, type InquiryRequestInput } from '@/lib/shared/schemas/inquiry'

type InquiryResponse = { received?: boolean; error?: { message?: string } }

export function CustomTripForm() {
  const [turnstileToken, setTurnstileToken] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const form = useForm<InquiryRequestInput>({
    resolver: zodResolver(inquiryRequestSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      destinationInterests: '',
      approximateDates: '',
      groupSize: 4,
      budgetRange: '',
      notes: '',
      turnstileToken: ''
    }
  })

  async function onSubmit(values: InquiryRequestInput) {
    setServerError(null)
    try {
      const response = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...values, turnstileToken })
      })
      const body = (await response.json()) as InquiryResponse
      if (!response.ok || !body.received) throw new Error(body.error?.message ?? 'The inquiry could not be sent. Please try again.')
      setSubmitted(true)
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'The inquiry could not be sent. Please try again.')
    }
  }

  if (submitted) {
    return (
      <div role="status" className="border border-pine/25 bg-porcelain p-8 shadow-[0_28px_80px_rgb(20_33_28/0.12)]">
        <p className="editorial-label text-coral">Inquiry received</p>
        <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">We will take it from here.</h2>
        <p className="mt-4 leading-7 text-ink/70">Your custom-trip inquiry was sent to the team. Expect a reply at the email address you provided. No payment was collected.</p>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="border border-ink/16 bg-porcelain p-5 shadow-[0_28px_80px_rgb(20_33_28/0.12)] sm:p-7" aria-label="Custom trip inquiry">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" autoComplete="name" {...form.register('name')} />
          <ErrorMessage>{form.formState.errors.name?.message}</ErrorMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
          <ErrorMessage>{form.formState.errors.email?.message}</ErrorMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone <span className="font-normal text-ink/50">(optional)</span></Label>
          <Input id="phone" type="tel" autoComplete="tel" {...form.register('phone')} />
          <ErrorMessage>{form.formState.errors.phone?.message}</ErrorMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="groupSize">Group size</Label>
          <Input id="groupSize" type="number" min={1} max={100} inputMode="numeric" {...form.register('groupSize', { valueAsNumber: true })} />
          <ErrorMessage>{form.formState.errors.groupSize?.message}</ErrorMessage>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="destinationInterests">Destination interests</Label>
          <Input id="destinationInterests" placeholder="Costa Rica, Dominican Republic, or open" {...form.register('destinationInterests')} />
          <ErrorMessage>{form.formState.errors.destinationInterests?.message}</ErrorMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="approximateDates">Approximate dates</Label>
          <Input id="approximateDates" placeholder="March 2027 or flexible spring break" {...form.register('approximateDates')} />
          <ErrorMessage>{form.formState.errors.approximateDates?.message}</ErrorMessage>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor="budgetRange">Budget range</Label>
        <Input id="budgetRange" placeholder="$800–$1,200 per person" {...form.register('budgetRange')} />
        <ErrorMessage>{form.formState.errors.budgetRange?.message}</ErrorMessage>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor="notes">What should this trip feel like?</Label>
        <Textarea id="notes" placeholder="Beach days, nightlife, outdoor adventure, food, accessibility needs, must-haves, or anything else." {...form.register('notes')} />
        <ErrorMessage>{form.formState.errors.notes?.message}</ErrorMessage>
      </div>

      <div className="mt-6">
        <TurnstileWidget siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
        {turnstileSiteKey && !turnstileToken ? <p className="mt-2 text-sm text-ink/60">Complete the challenge before submitting.</p> : null}
      </div>

      {serverError ? <div className="mt-4"><ErrorMessage>{serverError}</ErrorMessage></div> : null}
      <Button type="submit" size="lg" className="mt-6 w-full" disabled={form.formState.isSubmitting || Boolean(turnstileSiteKey && !turnstileToken)}>
        {form.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Send className="h-5 w-5" aria-hidden />}
        Send custom-trip inquiry
      </Button>
      <p className="mt-3 text-center text-xs leading-5 text-ink/55">Custom trips are inquiry-only. No payment is collected here.</p>
    </form>
  )
}
