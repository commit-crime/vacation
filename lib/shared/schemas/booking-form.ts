import { z } from 'zod'
import { isValidIsoDate } from '@/lib/shared/utils/dates'

const optionalIsoDate = z
  .string()
  .optional()
  .refine((value) => !value || isValidIsoDate(value), 'Enter a real calendar date.')

export function createBookingPanelSchema(input: { type: 'package' | 'rental'; minGuests: number; maxGuests: number }) {
  return z
    .object({
      departureId: z.string().optional(),
      startDate: optionalIsoDate,
      endDate: optionalIsoDate,
      guestCount: z.number().int().min(input.minGuests, `Select at least ${input.minGuests} guest${input.minGuests === 1 ? '' : 's'}.`).max(input.maxGuests, `This booking allows at most ${input.maxGuests} guests.`),
      customerName: z.string().trim().min(2, 'Enter the lead traveler name.').max(120),
      customerEmail: z.string().trim().email('Enter a valid email address.').max(254),
      customerPhone: z.string().trim().max(40).optional(),
      policyAcknowledged: z.boolean()
    })
    .superRefine((values, ctx) => {
      if (input.type === 'package' && !values.departureId) {
        ctx.addIssue({ code: 'custom', path: ['departureId'], message: 'Select a departure.' })
      }
      if (input.type === 'rental') {
        if (!values.startDate) ctx.addIssue({ code: 'custom', path: ['startDate'], message: 'Select a check-in date.' })
        if (!values.endDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Select a check-out date.' })
        if (values.startDate && values.endDate && values.endDate <= values.startDate) {
          ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Check-out must be after check-in.' })
        }
      }
      if (!values.policyAcknowledged) {
        ctx.addIssue({ code: 'custom', path: ['policyAcknowledged'], message: 'Acknowledge the cancellation policy before checkout.' })
      }
    })
}

export type BookingPanelFormValues = z.input<ReturnType<typeof createBookingPanelSchema>>
