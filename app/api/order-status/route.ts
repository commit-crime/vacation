import { NextResponse } from 'next/server'
import { z } from 'zod'
import { jsonError, noStore, parseQuery } from '@/lib/server/services/http'
import { getOrderStatusBySessionId } from '@/lib/server/services/orders'

const orderStatusQuerySchema = z.object({ sessionId: z.string().trim().min(8).max(240) }).strict()

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const input = parseQuery(request, orderStatusQuerySchema)
    const status = await getOrderStatusBySessionId(input.sessionId)
    return noStore(NextResponse.json(status))
  } catch (error) {
    return jsonError(error)
  }
}
