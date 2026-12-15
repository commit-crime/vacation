'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MapPin, Save, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { notifyAuthChanged } from '@/features/auth/lib/auth-events'
import type { SafeUser } from '@/lib/shared/types/store'

type ProfileResponse = {
  user?: SafeUser
  error?: { message?: string }
}

export function ProfileForm({ user }: { user: SafeUser }) {
  const router = useRouter()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [recipientName, setRecipientName] = useState(user.shippingAddress?.name ?? '')
  const [line1, setLine1] = useState(user.shippingAddress?.line1 ?? '')
  const [line2, setLine2] = useState(user.shippingAddress?.line2 ?? '')
  const [city, setCity] = useState(user.shippingAddress?.city ?? '')
  const [state, setState] = useState(user.shippingAddress?.state ?? '')
  const [postalCode, setPostalCode] = useState(user.shippingAddress?.postalCode ?? '')
  const [country, setCountry] = useState(user.shippingAddress?.country ?? 'US')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function clearAddress() {
    setRecipientName('')
    setLine1('')
    setLine2('')
    setCity('')
    setState('')
    setPostalCode('')
    setSuccess(null)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    const hasAddressInput = [recipientName, line1, line2, city, state, postalCode].some((value) => value.trim())
    const missingAddressField = !line1.trim() || !city.trim() || !state.trim() || !postalCode.trim() || !country.trim()
    if (hasAddressInput && missingAddressField) {
      setError('Complete the shipping address or use “Clear saved address” before saving.')
      return
    }

    const shippingAddress = hasAddressInput
      ? {
          ...(recipientName.trim() ? { name: recipientName.trim() } : {}),
          line1: line1.trim(),
          ...(line2.trim() ? { line2: line2.trim() } : {}),
          city: city.trim(),
          state: state.trim(),
          postalCode: postalCode.trim(),
          country: 'US' as const
        }
      : null

    setPending(true)
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() ? phone.trim() : null,
          shippingAddress
        })
      })
      const body = (await response.json()) as ProfileResponse
      if (!response.ok || !body.user) throw new Error(body.error?.message ?? 'The profile could not be saved. Please try again.')
      notifyAuthChanged()
      setSuccess('Profile and shipping details saved.')
      router.refresh()
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'The profile could not be saved. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="premium-card p-6" aria-labelledby="profile-edit-heading">
      <div className="flex items-start justify-between gap-4">
        <div>
          <UserRound className="h-8 w-8 text-coral" aria-hidden />
          <h2 id="profile-edit-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Profile & shipping</h2>
          <p className="mt-3 text-sm leading-6 text-ink/66">Update your display name, phone number, and saved shipping details. Your sign-in email stays fixed so verified order history remains safe.</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Name</Label>
            <Input id="profile-name" autoComplete="name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-phone">Phone <span className="font-normal text-ink/45">(optional)</span></Label>
            <Input id="profile-phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input id="profile-email" type="email" value={user.email} disabled readOnly />
            <p className="text-xs leading-5 text-ink/55">Email changes are not available because order visibility is tied to verified email ownership.</p>
          </div>
        </div>

        <fieldset className="border-t border-ink/10 pt-5">
          <legend className="editorial-label flex items-center gap-2 text-coral"><MapPin className="h-4 w-4" aria-hidden /> Default shipping address</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="shipping-name">Recipient name <span className="font-normal text-ink/45">(optional)</span></Label>
              <Input id="shipping-name" autoComplete="shipping name" maxLength={120} value={recipientName} onChange={(event) => setRecipientName(event.target.value)} placeholder={user.name} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="shipping-line1">Address line 1</Label>
              <Input id="shipping-line1" autoComplete="shipping address-line1" maxLength={160} value={line1} onChange={(event) => setLine1(event.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="shipping-line2">Address line 2 <span className="font-normal text-ink/45">(optional)</span></Label>
              <Input id="shipping-line2" autoComplete="shipping address-line2" maxLength={160} value={line2} onChange={(event) => setLine2(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shipping-city">City</Label>
              <Input id="shipping-city" autoComplete="shipping address-level2" maxLength={100} value={city} onChange={(event) => setCity(event.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="shipping-state">State</Label>
                <Input id="shipping-state" autoComplete="shipping address-level1" maxLength={100} value={state} onChange={(event) => setState(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-postal">ZIP code</Label>
                <Input id="shipping-postal" autoComplete="shipping postal-code" maxLength={20} value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="shipping-country">Country</Label>
              <Select id="shipping-country" autoComplete="shipping country" value={country} onChange={(event) => setCountry(event.target.value)}>
                <option value="US">United States</option>
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="button" variant="ghost" size="sm" onClick={clearAddress}>Clear saved address</Button>
            </div>
          </div>
        </fieldset>

        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        {success ? <p role="status" className="rounded-2xl border border-pine/20 bg-pine/8 p-3 text-sm font-bold text-pine">{success}</p> : null}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Save className="h-5 w-5" aria-hidden />}
          Save profile
        </Button>
      </form>
    </section>
  )
}
