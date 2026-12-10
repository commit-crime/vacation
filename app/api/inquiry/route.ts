import { NextResponse } from 'next/server'
import { jsonError, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { submitInquiry } from '@/lib/server/services/inquiry'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { inquiryRequestSchema } from '@/lib/shared/schemas/inquiry'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, inquiryRequestSchema)
    const ip = getClientIp(request)
    const limit = await consumeRateLimit({ name: 'inquiry-ip', identity: ip, limit: 6, windowSeconds: 3600 })
    if (!limit.allowed) throw new ServiceError(429, 'rate_limited', 'Too many inquiry submissions. Please wait before trying again.')
    const result = await submitInquiry(input, ip)
    return NextResponse.json(result)
  } catch (error) {
    return jsonError(error)
  }
}
