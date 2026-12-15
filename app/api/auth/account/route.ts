import { NextResponse } from 'next/server'
import { deleteUserAccount, requireUser } from '@/lib/server/services/auth'
import { clearSessionCookie } from '@/lib/server/services/auth-cookies'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { deleteAccountRequestSchema } from '@/lib/shared/schemas/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(request: Request) {
  try {
    const user = await requireUser()
    const input = await parseJsonBody(request, deleteAccountRequestSchema)
    const ip = getClientIp(request)
    const [userLimit, ipLimit] = await Promise.all([
      consumeRateLimit({ name: 'delete-account-user', identity: user.id, limit: 5, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'delete-account-ip', identity: ip, limit: 10, windowSeconds: 3600 })
    ])
    if (!userLimit.allowed || !ipLimit.allowed) {
      throw new ServiceError(429, 'rate_limited', 'Too many account deletion attempts. Please wait before trying again.')
    }

    await deleteUserAccount(user.id, input.password)
    const response = noStore(NextResponse.json({ ok: true }))
    clearSessionCookie(response)
    return response
  } catch (error) {
    return jsonError(error)
  }
}
