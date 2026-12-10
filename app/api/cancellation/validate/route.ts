import { NextResponse } from 'next/server'
import { getCancellationSummary } from '@/lib/server/services/cancellation'
import { jsonError, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { cancellationValidateSchema } from '@/lib/shared/schemas/cancellation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, cancellationValidateSchema)
    const limit = await consumeRateLimit({ name: 'cancellation-validate-ip', identity: getClientIp(request), limit: 20, windowSeconds: 300 })
    if (!limit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many cancellation attempts. Please wait before trying again.')
    const result = await getCancellationSummary(input.reservationId, input.token)
    return NextResponse.json(result)
  } catch (error) {
    return jsonError(error)
  }
}
