import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminUser } from '@/lib/server/services/auth'
import { updateProduct } from '@/lib/server/services/catalog'
import { jsonError, noStore, parseJsonBody, ServiceError, validationError } from '@/lib/server/services/http'
import { adminProductInputSchema } from '@/lib/shared/schemas/store'

const productIdSchema = z.string().uuid()

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request, context: { params: Promise<{ productId: string }> }) {
  try {
    await requireAdminUser()
    const { productId } = await context.params
    const parsedId = productIdSchema.safeParse(productId)
    if (!parsedId.success) throw validationError(parsedId.error)
    if (!parsedId.data) throw new ServiceError(400, 'validation_error', 'The product id is invalid.')
    const input = await parseJsonBody(request, adminProductInputSchema)
    const product = await updateProduct(parsedId.data, input)
    return noStore(NextResponse.json({ product }))
  } catch (error) {
    return jsonError(error)
  }
}
