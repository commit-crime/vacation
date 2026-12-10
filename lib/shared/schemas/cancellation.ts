import { z } from 'zod'
import { uuidSchema } from '@/lib/shared/schemas/common'

export const cancellationTokenSchema = z.string().min(32).max(512)

export const cancellationValidateSchema = z
  .object({
    reservationId: uuidSchema,
    token: cancellationTokenSchema
  })
  .strict()

export const cancellationConfirmSchema = z
  .object({
    reservationId: uuidSchema,
    token: cancellationTokenSchema,
    confirm: z.literal(true)
  })
  .strict()
