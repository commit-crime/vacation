import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminUser } from '@/lib/server/services/auth'
import { jsonError, noStore, parseJsonBody, validationError } from '@/lib/server/services/http'
import { updateOrderFulfillment } from '@/lib/server/services/orders'
import { adminOrderUpdateSchema } from '@/lib/shared/schemas/store'

const orderIdSchema = z.string().uuid()

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const admin = await requireAdminUser()
    const { orderId } = await context.params
    const parsedId = orderIdSchema.safeParse(orderId)
    if (!parsedId.success) throw validationError(parsedId.error)
    const input = await parseJsonBody(request, adminOrderUpdateSchema)
    const order = await updateOrderFulfillment(parsedId.data, input.fulfillmentStatus, admin.id)
    return noStore(NextResponse.json({ order }))
  } catch (error) {
    return jsonError(error)
  }
}
