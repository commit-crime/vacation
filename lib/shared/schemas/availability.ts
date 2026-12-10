import { z } from 'zod'
import { guestCountSchema, isoDateSchema } from '@/lib/shared/schemas/common'

export const availabilityQuerySchema = z
  .object({
    offeringId: z.string().trim().min(1).max(120),
    departureId: z.string().trim().min(1).max(120).optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    guestCount: z.coerce.number().pipe(guestCountSchema)
  })
  .strict()

export type AvailabilityQueryInput = z.infer<typeof availabilityQuerySchema>
