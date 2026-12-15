import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/server/services/auth'
import { jsonError, noStore, parseJsonBody, ServiceError } from '@/lib/server/services/http'
import { consumeRateLimit, getClientIp } from '@/lib/server/services/rate-limit'
import { createStoreCheckout } from '@/lib/server/services/store-checkout'
import { storeCheckoutRequestSchema } from '@/lib/shared/schemas/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const parsed = await parseJsonBody(request, storeCheckoutRequestSchema)
    const account = await getCurrentUser()
    const input = account
      ? {
          ...parsed,
          customer: {
            name: account.name,
            email: account.email,
            ...(parsed.customer.phone ? { phone: parsed.customer.phone } : {})
          }
        }
      : parsed
    const ip = getClientIp(request)
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ name: 'store-checkout-ip', identity: ip, limit: 12, windowSeconds: 3600 }),
      consumeRateLimit({ name: 'store-checkout-email', identity: input.customer.email.toLowerCase(), limit: 8, windowSeconds: 3600 })
    ])
    if (!ipLimit.allowed || !emailLimit.allowed) {
      throw new ServiceError(429, 'rate_limited', 'Too many checkout attempts. Please wait before trying again.')
    }
    const result = await createStoreCheckout(input, account)
    return noStore(NextResponse.json(result))
  } catch (error) {
    return jsonError(error)
  }
}
