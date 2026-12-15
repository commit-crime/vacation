import { NextResponse } from 'next/server'
import { requireAdminUser } from '@/lib/server/services/auth'
import { createProduct } from '@/lib/server/services/catalog'
import { jsonError, noStore, parseJsonBody } from '@/lib/server/services/http'
import { adminProductInputSchema } from '@/lib/shared/schemas/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    await requireAdminUser()
    const input = await parseJsonBody(request, adminProductInputSchema)
    const product = await createProduct(input)
    return noStore(NextResponse.json({ product }, { status: 201 }))
  } catch (error) {
    return jsonError(error)
  }
}
