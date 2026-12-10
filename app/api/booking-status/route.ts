import { NextResponse } from 'next/server'
import { getBookingStatusBySessionId } from '@/lib/server/services/booking-status'
import { jsonError, noStore, parseQuery } from '@/lib/server/services/http'
import { bookingStatusQuerySchema } from '@/lib/shared/schemas/booking-status'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const input = parseQuery(request, bookingStatusQuerySchema)
    const result = await getBookingStatusBySessionId(input.sessionId)
    return noStore(NextResponse.json(result))
  } catch (error) {
    return noStore(jsonError(error))
  }
}
