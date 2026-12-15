import 'server-only'

import { and, desc, eq, inArray, or } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { orderItems, orders, type Order, type OrderItem } from '@/lib/server/db/schema'
import { ServiceError } from '@/lib/server/services/http'
import type { AdminOrderDTO, OrderDTO, OrderItemDTO, OrderStatusResponse, SafeUser, ShippingAddressDTO } from '@/lib/shared/types/store'
import { isUuid } from '@/lib/shared/utils/uuid'

function shippingAddressFromJson(value: unknown): ShippingAddressDTO | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const text = (key: string) => typeof input[key] === 'string' && input[key] ? input[key] as string : null
  return {
    name: text('name'),
    line1: text('line1'),
    line2: text('line2'),
    city: text('city'),
    state: text('state'),
    postalCode: text('postalCode'),
    country: text('country')
  }
}

function orderItemToDTO(item: OrderItem): OrderItemDTO {
  return {
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    imagePath: item.imagePath,
    unitPriceCents: item.unitPriceCents,
    quantity: item.quantity,
    lineTotalCents: item.lineTotalCents
  }
}

export function orderToDTO(order: Order, items: OrderItem[]): OrderDTO {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    currency: order.currency,
    shippingAddress: shippingAddressFromJson(order.shippingAddress),
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    items: items.map(orderItemToDTO)
  }
}

function adminOrderToDTO(order: Order, items: OrderItem[]): AdminOrderDTO {
  return {
    ...orderToDTO(order, items),
    amountRefundedCents: order.amountRefundedCents,
    stripeCheckoutSessionId: order.stripeCheckoutSessionId,
    stripePaymentIntentId: order.stripePaymentIntentId,
    stripeChargeId: order.stripeChargeId,
    stripeRefundId: order.stripeRefundId
  }
}

async function attachItems(orderRows: Order[]) {
  if (orderRows.length === 0) return new Map<string, OrderItem[]>()
  const itemRows = await getDb()
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderRows.map((order) => order.id)))
  const grouped = new Map<string, OrderItem[]>()
  for (const item of itemRows) {
    const list = grouped.get(item.orderId) ?? []
    list.push(item)
    grouped.set(item.orderId, list)
  }
  return grouped
}

function orderVisibilityCondition(user: SafeUser) {
  const conditions = [eq(orders.userId, user.id)]
  if (user.emailVerified) conditions.push(eq(orders.customerEmail, user.email.toLowerCase()))
  return or(...conditions)
}

export async function listOrdersForUser(user: SafeUser) {
  const rows = await getDb()
    .select()
    .from(orders)
    .where(orderVisibilityCondition(user))
    .orderBy(desc(orders.createdAt))
    .limit(100)
  const grouped = await attachItems(rows)
  return rows.map((order) => orderToDTO(order, grouped.get(order.id) ?? []))
}

export async function getOrderForUser(user: SafeUser, orderId: string) {
  if (!isUuid(orderId)) return null
  const rows = await getDb()
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), orderVisibilityCondition(user)))
    .limit(1)
  const order = rows[0]
  if (!order) return null
  const grouped = await attachItems([order])
  return orderToDTO(order, grouped.get(order.id) ?? [])
}

export async function listOrdersForAdmin() {
  const rows = await getDb().select().from(orders).orderBy(desc(orders.createdAt)).limit(200)
  const grouped = await attachItems(rows)
  return rows.map((order) => adminOrderToDTO(order, grouped.get(order.id) ?? []))
}

export async function getOrderForAdmin(orderId: string) {
  if (!isUuid(orderId)) return null
  const rows = await getDb().select().from(orders).where(eq(orders.id, orderId)).limit(1)
  const order = rows[0]
  if (!order) return null
  const grouped = await attachItems([order])
  return adminOrderToDTO(order, grouped.get(order.id) ?? [])
}

export async function updateOrderFulfillment(orderId: string, fulfillmentStatus: 'unfulfilled' | 'fulfilled', actorUserId?: string) {
  const existing = await getOrderForAdmin(orderId)
  if (!existing) throw new ServiceError(404, 'order_not_found', 'The order could not be found.')
  if (fulfillmentStatus === 'fulfilled' && existing.paymentStatus !== 'paid') {
    throw new ServiceError(409, 'order_not_paid', 'Only paid orders can be marked fulfilled.')
  }
  const rows = await getDb().transaction(async (tx) => {
    const updateConditions = [eq(orders.id, orderId)]
    if (fulfillmentStatus === 'fulfilled') updateConditions.push(eq(orders.paymentStatus, 'paid'))
    const updated = await tx
      .update(orders)
      .set({ fulfillmentStatus, updatedAt: new Date() })
      .where(and(...updateConditions))
      .returning()
    if (!updated[0]) return []
    await recordAuditEvent(tx, {
      orderId,
      userId: actorUserId ?? null,
      eventType: 'store_order_fulfillment_updated',
      metadata: { fulfillmentStatus }
    })
    return updated
  })
  if (!rows[0]) {
    if (fulfillmentStatus === 'fulfilled') throw new ServiceError(409, 'order_not_paid', 'Only paid orders can be marked fulfilled.')
    throw new ServiceError(404, 'order_not_found', 'The order could not be found.')
  }
  const grouped = await attachItems([rows[0]])
  return adminOrderToDTO(rows[0], grouped.get(rows[0].id) ?? [])
}

export async function getOrderStatusBySessionId(sessionId: string): Promise<OrderStatusResponse> {
  const rows = await getDb().select().from(orders).where(eq(orders.stripeCheckoutSessionId, sessionId)).limit(1)
  const order = rows[0]
  if (!order) throw new ServiceError(404, 'order_not_found', 'We could not find an order for this checkout session.')
  return {
    orderNumber: order.orderNumber,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    totalCents: order.totalCents,
    currency: order.currency
  }
}
