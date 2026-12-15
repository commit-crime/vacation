import { z } from 'zod'
import { isValidIsoDate } from '@/lib/shared/utils/dates'

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date in YYYY-MM-DD format.')
  .refine(isValidIsoDate, 'Enter a real calendar date.')

export const uuidSchema = z.string().uuid()

export const guestCountSchema = z.number().int().min(1).max(100)

export const phoneSchema = z
  .string()
  .trim()
  .max(40)
  .regex(/^[+0-9().\-\s]*$/, 'Enter a valid phone number.')
  .optional()


export const shippingAddressSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    line1: z.string().trim().min(2).max(160),
    line2: z.string().trim().min(1).max(160).optional(),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().max(20).regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,19}$/, 'Enter a valid postal code.'),
    country: z.literal('US')
  })
  .strict()

export const customerSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phone: phoneSchema
  })
  .strict()
