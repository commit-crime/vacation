import { z } from 'zod'
import { phoneSchema } from '@/lib/shared/schemas/common'

export const inquiryRequestSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter at least 2 characters.').max(120),
    email: z.string().trim().email('Enter a valid email address.').max(254),
    phone: phoneSchema,
    destinationInterests: z.string().trim().min(2, 'Enter at least 2 characters.').max(500),
    approximateDates: z.string().trim().min(2, 'Enter at least 2 characters.').max(160),
    groupSize: z.number().int().min(1).max(100),
    budgetRange: z.string().trim().min(2, 'Enter at least 2 characters.').max(120),
    notes: z.string().trim().max(3000).optional(),
    turnstileToken: z.string().max(2048).optional()
  })
  .strict()

export type InquiryRequestInput = z.infer<typeof inquiryRequestSchema>
