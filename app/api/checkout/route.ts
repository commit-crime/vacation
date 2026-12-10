import { NextResponse } from 'next/server'
import { createCheckout } from '@/lib/server/services/checkout'
import { jsonError, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { checkoutRequestSchema } from '@/lib/shared/schemas/checkout'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, checkoutRequestSchema)
    const ip = getClientIp(request)
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ name: 'checkout-ip', identity: ip, limit: 12, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'checkout-email', identity: input.customer.email.toLowerCase(), limit: 8, windowSeconds: 3600 })
    ])
    if (!ipLimit.allowed || !emailLimit.allowed) {
      throw new ServiceError(429, 'rate_limited', 'Too many checkout attempts. Please wait before trying again.')
    }
    const result = await createCheckout(input)
    return NextResponse.json(result)
  } catch (error) {
    return jsonError(error)
  }
}
