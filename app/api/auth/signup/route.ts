import { NextResponse } from 'next/server'
import { createAuthSession, createEmailVerificationToken, createUserAccount, safeUser } from '@/lib/server/services/auth'
import { setSessionCookie } from '@/lib/server/services/auth-cookies'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { signupRequestSchema } from '@/lib/shared/schemas/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, signupRequestSchema)
    const email = input.email.toLowerCase()
    const ip = getClientIp(request)
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ name: 'signup-ip', identity: ip, limit: 12, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'signup-email', identity: email, limit: 4, windowSeconds: 3600 })
    ])
    if (!ipLimit.allowed || !emailLimit.allowed) {
      throw new ServiceError(429, 'rate_limited', 'Too many signup attempts. Please wait before trying again.')
    }

    const user = await createUserAccount(input)
    if (!user) throw new ServiceError(409, 'account_exists', 'An account already exists for this email. Log in instead.')

    try {
      const verificationToken = await createEmailVerificationToken(user.id)
      const { sendEmailVerificationEmail } = await import('@/lib/server/services/email')
      await sendEmailVerificationEmail({ name: user.name, email: user.email, token: verificationToken })
    } catch (error) {
      console.error('signup_verification_email_failed', { userId: user.id, errorType: error instanceof Error ? error.name : 'unknown' })
    }

    const session = await createAuthSession(user.id)
    const response = noStore(NextResponse.json({ user: safeUser(user) }))
    setSessionCookie(response, session.token, session.expiresAt)
    return response
  } catch (error) {
    return jsonError(error)
  }
}
