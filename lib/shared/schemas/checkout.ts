import { z } from 'zod'
import { customerSchema, guestCountSchema, isoDateSchema } from '@/lib/shared/schemas/common'

export const checkoutRequestSchema = z
  .object({
    offeringId: z.string().trim().min(1).max(120),
    departureId: z.string().trim().min(1).max(120).nullish(),
    startDate: isoDateSchema.nullish(),
    endDate: isoDateSchema.nullish(),
    guestCount: guestCountSchema,
    policyAcknowledged: z.literal(true),
    customer: customerSchema,
    idempotencyKey: z.string().uuid()
  })
  .strict()

export type CheckoutRequestInput = z.infer<typeof checkoutRequestSchema>
