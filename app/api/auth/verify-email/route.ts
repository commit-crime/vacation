import { NextResponse } from 'next/server'
import { z } from 'zod'
import { consumeEmailVerificationToken } from '@/lib/server/services/auth'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) }).strict()

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, verifyEmailSchema)
    const limit = await consumeRateLimit({ name: 'verify-email', identity: getClientIp(request), limit: 20, windowSeconds: 3600 })
    if (!limit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many verification attempts. Please wait before trying again.')
    const user = await consumeEmailVerificationToken(input.token)
    if (!user) throw new ServiceError(400, 'verification_invalid', 'This verification link is invalid or has expired. Request a new one from your account.')
    return noStore(NextResponse.json({ ok: true }))
  } catch (error) {
    return jsonError(error)
  }
}
