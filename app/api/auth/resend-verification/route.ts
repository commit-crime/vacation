import { NextResponse } from 'next/server'
import { createEmailVerificationToken, requireUser } from '@/lib/server/services/auth'
import { jsonError, noStore, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    if (user.emailVerified) return noStore(NextResponse.json({ ok: true, alreadyVerified: true }))
    const [userLimit, ipLimit] = await Promise.all([
      consumeRateLimit({ name: 'verification-email-user', identity: user.id, limit: 4, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'verification-email-ip', identity: getClientIp(request), limit: 12, windowSeconds: 3600 })
    ])
    if (!userLimit.allowed || !ipLimit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many verification emails. Please wait before trying again.')
    const token = await createEmailVerificationToken(user.id)
    const { sendEmailVerificationEmail } = await import('@/lib/server/services/email')
    await sendEmailVerificationEmail({ name: user.name, email: user.email, token })
    return noStore(NextResponse.json({ ok: true }))
  } catch (error) {
    return jsonError(error)
  }
}
