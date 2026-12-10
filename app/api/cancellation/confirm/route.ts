import { NextResponse } from 'next/server'
import { confirmCancellation } from '@/lib/server/services/cancellation'
import { jsonError, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { cancellationConfirmSchema } from '@/lib/shared/schemas/cancellation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, cancellationConfirmSchema)
    const limit = await consumeRateLimit({ name: 'cancellation-confirm-ip', identity: getClientIp(request), limit: 10, windowSeconds: 300 })
    if (!limit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many cancellation attempts. Please wait before trying again.')
    const result = await confirmCancellation({ reservationId: input.reservationId, token: input.token })
    return NextResponse.json(result)
  } catch (error) {
    return jsonError(error)
  }
}
