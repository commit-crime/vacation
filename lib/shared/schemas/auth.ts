import { z } from 'zod'

export const emailSchema = z.string().trim().email('Enter a valid email address.').max(254)

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Use 128 characters or fewer.')
  .regex(/[a-zA-Z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.')

export const signupRequestSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter at least 2 characters.').max(120),
    email: emailSchema,
    password: passwordSchema
  })
  .strict()

export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Enter your password.').max(128)
  })
  .strict()

const optionalAddressText = (maxLength: number) => z.string().trim().min(1).max(maxLength).optional()

export const profileShippingAddressSchema = z
  .object({
    name: optionalAddressText(120),
    line1: optionalAddressText(160),
    line2: optionalAddressText(160),
    city: optionalAddressText(100),
    state: optionalAddressText(100),
    postalCode: z.string().trim().max(20).regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,19}$/, 'Enter a valid postal code.').optional(),
    country: z.literal('US').optional()
  })
  .strict()
  .superRefine((value, context) => {
    const hasAnyValue = Object.values(value).some(Boolean)
    if (!hasAnyValue) return
    for (const key of ['line1', 'city', 'state', 'postalCode', 'country'] as const) {
      if (!value[key]) {
        context.addIssue({ code: 'custom', message: 'Complete the shipping address or clear all address fields.', path: [key] })
      }
    }
  })

export const profileUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter at least 2 characters.').max(120),
    phone: z.string().trim().max(40).regex(/^[+0-9().\-\s]*$/, 'Enter a valid phone number.').nullable().optional(),
    shippingAddress: profileShippingAddressSchema.nullable().optional()
  })
  .strict()

export const deleteAccountRequestSchema = z
  .object({
    password: z.string().min(1, 'Enter your password.').max(128)
  })
  .strict()

export type SignupRequestInput = z.infer<typeof signupRequestSchema>
export type LoginRequestInput = z.infer<typeof loginRequestSchema>
export type ProfileUpdateRequestInput = z.infer<typeof profileUpdateRequestSchema>
export type DeleteAccountRequestInput = z.infer<typeof deleteAccountRequestSchema>
