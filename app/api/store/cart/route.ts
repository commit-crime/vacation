import { NextResponse } from 'next/server'
import { quoteCart } from '@/lib/server/services/cart'
import { jsonError, noStore, parseJsonBody } from '@/lib/server/services/http'
import { cartQuoteRequestSchema } from '@/lib/shared/schemas/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, cartQuoteRequestSchema)
    const quote = await quoteCart(input.items)
    return noStore(NextResponse.json(quote))
  } catch (error) {
    return jsonError(error)
  }
}
