import { NextResponse } from 'next/server'
import { authenticateUser, createAuthSession, safeUser } from '@/lib/server/services/auth'
import { setSessionCookie } from '@/lib/server/services/auth-cookies'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { loginRequestSchema } from '@/lib/shared/schemas/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, loginRequestSchema)
    const email = input.email.toLowerCase()
    const ip = getClientIp(request)
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ name: 'login-ip', identity: ip, limit: 20, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'login-email', identity: email, limit: 8, windowSeconds: 3600 })
    ])
    if (!ipLimit.allowed || !emailLimit.allowed) {
      throw new ServiceError(429, 'rate_limited', 'Too many login attempts. Please wait before trying again.')
    }

    const user = await authenticateUser(input)
    if (!user) throw new ServiceError(401, 'invalid_credentials', 'The email or password is incorrect.')
    const session = await createAuthSession(user.id)
    const response = noStore(NextResponse.json({ user: safeUser(user) }))
    setSessionCookie(response, session.token, session.expiresAt)
    return response
  } catch (error) {
    return jsonError(error)
  }
}
