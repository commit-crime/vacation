'use client'

import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarDays, CreditCard, Loader2, ShieldCheck } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAvailability } from '@/features/booking/hooks/use-availability'
import { createBookingPanelSchema, type BookingPanelFormValues } from '@/lib/shared/schemas/booking-form'
import type { AvailabilityReason } from '@/lib/shared/types/booking'
import type { PublicOfferingConfig } from '@/lib/shared/types/offerings'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

const reasonMessages: Record<AvailabilityReason, string> = {
  inactive_offering: 'This offering is no longer available.',
  invalid_date_range: 'Choose a valid date range.',
  below_min_nights: 'The selected stay is shorter than the minimum.',
  above_max_nights: 'The selected stay is longer than the maximum.',
  insufficient_capacity: 'There is not enough remaining capacity for that group size.',
  overlapping_reservation: 'Those dates overlap an existing reservation.',
  blackout_dates: 'Those dates include unavailable blackout dates.',
  invalid_guest_count: 'Choose a valid guest count.',
  inactive_departure: 'That departure is not currently bookable.',
  missing_departure: 'Select a departure.',
  missing_dates: 'Select check-in and check-out dates.'
}

type CheckoutResponse = {
  checkoutUrl?: string
  error?: { code?: string; message?: string }
}

function guestOptions(min: number, max: number) {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index)
}

export function BookingPanel({ offering, policySummary }: { offering: PublicOfferingConfig; policySummary: string }) {
  const minGuests = offering.type === 'package' ? offering.minGuests : 1
  const maxGuests = offering.maxGuests
  const schema = useMemo(() => createBookingPanelSchema({ type: offering.type, minGuests, maxGuests }), [offering.type, minGuests, maxGuests])
  const defaultDeparture = offering.type === 'package' ? offering.departures.find((departure) => departure.active)?.id : undefined
  const [serverError, setServerError] = useState<string | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [lastPayloadFingerprint, setLastPayloadFingerprint] = useState<string | null>(null)

  const form = useForm<BookingPanelFormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: {
      departureId: defaultDeparture,
      startDate: '',
      endDate: '',
      guestCount: minGuests,
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      policyAcknowledged: false
    }
  })

  const departureId = useWatch({ control: form.control, name: 'departureId' })
  const startDate = useWatch({ control: form.control, name: 'startDate' })
  const endDate = useWatch({ control: form.control, name: 'endDate' })
  const guestCount = useWatch({ control: form.control, name: 'guestCount' })
  const availabilitySelection = useMemo(
    () => ({ departureId, startDate, endDate, guestCount }),
    [departureId, startDate, endDate, guestCount]
  )
  const availability = useAvailability(offering, availabilitySelection)
  const selectedDeparture = offering.type === 'package' ? offering.departures.find((departure) => departure.id === departureId) : null

  async function onSubmit(values: BookingPanelFormValues) {
    setServerError(null)
    const payload = {
      offeringId: offering.id,
      departureId: offering.type === 'package' ? values.departureId : null,
      startDate: offering.type === 'rental' ? values.startDate : null,
      endDate: offering.type === 'rental' ? values.endDate : null,
      guestCount: values.guestCount,
      policyAcknowledged: values.policyAcknowledged,
      customer: {
        name: values.customerName,
        email: values.customerEmail,
        ...(values.customerPhone ? { phone: values.customerPhone } : {})
      },
      idempotencyKey
    }
    const payloadFingerprint = JSON.stringify({ ...payload, idempotencyKey: null })
    if (lastPayloadFingerprint !== payloadFingerprint) {
      const nextIdempotencyKey = crypto.randomUUID()
      payload.idempotencyKey = nextIdempotencyKey
      setIdempotencyKey(nextIdempotencyKey)
      setLastPayloadFingerprint(payloadFingerprint)
    }

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const body = (await response.json()) as CheckoutResponse
      if (!response.ok || !body.checkoutUrl) {
        throw new Error(body.error?.message ?? 'Payment could not be started. Please try again.')
      }
      window.location.assign(body.checkoutUrl)
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Payment could not be started. Please try again.')
    }
  }

  const availabilityMessage = availability.error
    ? availability.error
    : availability.result?.available
      ? null
      : availability.result?.reasons.map((reason) => reasonMessages[reason]).join(' ')
  const availabilityStateKey = availability.loading
    ? 'loading'
    : availability.result?.available
      ? 'available'
      : availabilityMessage
        ? 'unavailable'
        : 'idle'

  return (
    <aside aria-labelledby="booking-panel-title" className="relative overflow-hidden border border-ink/18 bg-porcelain p-5 shadow-[0_28px_80px_rgb(20_33_28/0.12)] before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[linear-gradient(90deg,#c65335,#d7a13a,#1e6f69)] sm:p-6 lg:sticky lg:top-24">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="editorial-label text-coral">Book this {offering.type}</p>
          <h2 id="booking-panel-title" className="mt-2 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Reserve your spot</h2>
        </div>
        <span className="flex h-11 w-11 items-center justify-center border border-ink/18 bg-sand text-pine" aria-hidden>
          <CreditCard className="h-5 w-5" />
        </span>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate={false}>
        {offering.type === 'package' ? (
          <div className="space-y-2">
            <Label htmlFor="departureId">Departure</Label>
            <Select id="departureId" aria-invalid={Boolean(form.formState.errors.departureId)} {...form.register('departureId')}>
              {offering.departures.filter((departure) => departure.active).map((departure) => (
                <option key={departure.id} value={departure.id}>
                  {displayDateRange(departure.startDate, departure.endDate)} · {formatMoney(departure.pricePerPersonCents)}/person
                </option>
              ))}
            </Select>
            <ErrorMessage>{form.formState.errors.departureId?.message}</ErrorMessage>
            {selectedDeparture ? <p className="text-sm text-ink/65">Capacity is limited to {selectedDeparture.capacity} travelers.</p> : null}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="startDate">Check-in</Label>
              <Input id="startDate" type="date" aria-invalid={Boolean(form.formState.errors.startDate)} {...form.register('startDate')} />
              <ErrorMessage>{form.formState.errors.startDate?.message}</ErrorMessage>
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">Check-out</Label>
              <Input id="endDate" type="date" aria-invalid={Boolean(form.formState.errors.endDate)} {...form.register('endDate')} />
              <ErrorMessage>{form.formState.errors.endDate?.message}</ErrorMessage>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="guestCount">{offering.type === 'package' ? 'Travelers' : 'Guests'}</Label>
          <Select id="guestCount" aria-invalid={Boolean(form.formState.errors.guestCount)} {...form.register('guestCount', { valueAsNumber: true })}>
            {guestOptions(minGuests, maxGuests).map((count) => (
              <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>
            ))}
          </Select>
          <ErrorMessage>{form.formState.errors.guestCount?.message}</ErrorMessage>
        </div>

        <div aria-live="polite" className="border border-ink/14 bg-shell/70 p-4">
          <div key={availabilityStateKey} className="availability-swap">
            {availability.loading ? (
              <p className="flex items-center gap-2 text-sm font-bold text-pine"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking live availability…</p>
            ) : availability.result?.available && availability.result.pricing ? (
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-pine"><CalendarDays className="h-4 w-4" aria-hidden /> Available now</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div className="text-sm text-ink/68">
                    {offering.type === 'package'
                      ? `${formatMoney(availability.result.pricing.unitAmountCents)} × ${availability.result.pricing.quantity} traveler${availability.result.pricing.quantity === 1 ? '' : 's'}`
                      : `${formatMoney(availability.result.pricing.unitAmountCents)} × ${availability.result.pricing.quantity} night${availability.result.pricing.quantity === 1 ? '' : 's'}${availability.result.pricing.fixedFeeCents ? ` + ${formatMoney(availability.result.pricing.fixedFeeCents)} fee` : ''}`}
                    {availability.result.remainingCapacity !== null && offering.type === 'package' ? <p className="mt-1">{availability.result.remainingCapacity} spots remaining</p> : null}
                  </div>
                  <p className="font-display text-4xl leading-none tracking-[-0.035em] text-ink">{formatMoney(availability.result.pricing.totalCents)}</p>
                </div>
              </div>
            ) : availabilityMessage ? (
              <p className="text-sm font-bold text-[#a63c26]">{availabilityMessage}</p>
            ) : (
              <p className="text-sm text-ink/65">Select dates and guests to check live availability.</p>
            )}
          </div>
        </div>

        <div className="space-y-4 border-t border-ink/10 pt-5">
          <div className="space-y-2">
            <Label htmlFor="customerName">Lead traveler name</Label>
            <Input id="customerName" autoComplete="name" aria-invalid={Boolean(form.formState.errors.customerName)} {...form.register('customerName')} />
            <ErrorMessage>{form.formState.errors.customerName?.message}</ErrorMessage>
          </div>
          <div className="space-y-2">
            <Label htmlFor="customerEmail">Email</Label>
            <Input id="customerEmail" type="email" autoComplete="email" aria-invalid={Boolean(form.formState.errors.customerEmail)} {...form.register('customerEmail')} />
            <ErrorMessage>{form.formState.errors.customerEmail?.message}</ErrorMessage>
          </div>
          <div className="space-y-2">
            <Label htmlFor="customerPhone">Phone <span className="font-normal text-ink/55">(optional)</span></Label>
            <Input id="customerPhone" type="tel" autoComplete="tel" aria-invalid={Boolean(form.formState.errors.customerPhone)} {...form.register('customerPhone')} />
            <ErrorMessage>{form.formState.errors.customerPhone?.message}</ErrorMessage>
          </div>
        </div>

        <div className="border border-ink/12 bg-sand/75 p-4">
          <div className="flex items-start gap-3">
            <Controller
              control={form.control}
              name="policyAcknowledged"
              render={({ field }) => (
                <Checkbox
                  id="policyAcknowledged"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  aria-invalid={Boolean(form.formState.errors.policyAcknowledged)}
                />
              )}
            />
            <div>
              <Label htmlFor="policyAcknowledged" className="normal-case leading-5 tracking-normal">I understand and accept the cancellation policy.</Label>
              <p className="mt-1 text-sm leading-5 text-ink/68">{policySummary}</p>
              <ErrorMessage>{form.formState.errors.policyAcknowledged?.message}</ErrorMessage>
            </div>
          </div>
        </div>

        {serverError ? <ErrorMessage>{serverError}</ErrorMessage> : null}
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting || availability.loading || !availability.result?.available}>
          {form.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
          Continue to secure checkout
        </Button>
        <p className="flex items-start gap-2 text-xs leading-5 text-ink/60"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine" aria-hidden /> Payment is completed on Stripe-hosted checkout. Your card details never touch this website.</p>
      </form>
    </aside>
  )
}
