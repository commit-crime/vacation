import { z } from 'zod'

export const bookingStatusQuerySchema = z
  .object({
    sessionId: z.string().trim().min(8).max(200)
  })
  .strict()
