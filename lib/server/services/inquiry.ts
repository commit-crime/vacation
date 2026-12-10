import 'server-only'

import { ServiceError } from '@/lib/server/services/http'
import { sendInquiryEmail } from '@/lib/server/services/email'
import type { InquiryRequestInput } from '@/lib/shared/schemas/inquiry'

type TurnstileVerifyResponse = {
  success?: boolean
  'error-codes'?: string[]
}

export async function verifyTurnstileToken(token: string | undefined, remoteIp?: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return
  if (!token) throw new ServiceError(400, 'validation_error', 'Complete the spam-protection challenge before submitting.')

  const body = new URLSearchParams({ secret, response: token })
  if (remoteIp && remoteIp !== 'unknown') body.set('remoteip', remoteIp)
  let response: Response
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      cache: 'no-store'
    })
  } catch {
    throw new ServiceError(502, 'spam_verification_unavailable', 'Spam protection could not be verified. Please try again.')
  }
  if (!response.ok) throw new ServiceError(502, 'spam_verification_unavailable', 'Spam protection could not be verified. Please try again.')
  const result = (await response.json()) as TurnstileVerifyResponse
  if (!result.success) throw new ServiceError(400, 'spam_verification_failed', 'Spam protection verification failed. Please try again.')
}

export async function submitInquiry(input: InquiryRequestInput, remoteIp?: string) {
  await verifyTurnstileToken(input.turnstileToken, remoteIp)
  try {
    await sendInquiryEmail(input)
  } catch (error) {
    console.error('inquiry_email_delivery_failed', { errorType: error instanceof Error ? error.name : 'unknown' })
  }
  return { received: true }
}
