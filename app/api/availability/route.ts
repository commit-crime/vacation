import { NextResponse } from 'next/server'
import { evaluateAvailability } from '@/lib/server/services/availability'
import { jsonError, noStore, parseQuery } from '@/lib/server/services/http'
import { availabilityQuerySchema } from '@/lib/shared/schemas/availability'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const input = parseQuery(request, availabilityQuerySchema)
    const result = await evaluateAvailability(input)
    return noStore(NextResponse.json(result))
  } catch (error) {
    return noStore(jsonError(error))
  }
}
