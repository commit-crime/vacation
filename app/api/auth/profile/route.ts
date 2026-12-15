import { NextResponse } from 'next/server'
import { requireUser, updateUserProfile } from '@/lib/server/services/auth'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit } from '@/lib/server/services/rate-limit'
import { profileUpdateRequestSchema } from '@/lib/shared/schemas/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request) {
  try {
    const user = await requireUser()
    const input = await parseJsonBody(request, profileUpdateRequestSchema)
    const limit = await consumeRateLimit({ name: 'profile-update', identity: user.id, limit: 30, windowSeconds: 3600 })
    if (!limit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many profile updates. Please wait before trying again.')

    const updatedUser = await updateUserProfile(user.id, input)
    return noStore(NextResponse.json({ user: updatedUser }))
  } catch (error) {
    return jsonError(error)
  }
}
