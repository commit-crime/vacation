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

export type SignupRequestInput = z.infer<typeof signupRequestSchema>
export type LoginRequestInput = z.infer<typeof loginRequestSchema>
