import 'server-only'

import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gte, isNull, sql } from 'drizzle-orm'
import { getAppUrl } from '@/lib/server/config/site'
import { getDb } from '@/lib/server/db/client'
import { orderItems, orders, products, type Order } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { quoteCartForCheckout } from '@/lib/server/services/cart'
import { ServiceError } from '@/lib/server/services/http'
import { checkoutExpiryTimes, createStoreCheckoutSession, retrieveCheckoutSession } from '@/lib/server/services/stripe'
import type { StoreCheckoutRequestInput } from '@/lib/shared/schemas/store'
import type { SafeUser } from '@/lib/shared/types/store'


function canonicalShippingAddress(address: StoreCheckoutRequestInput['shippingAddress']) {
  return {
    name: address.name.trim(),
    line1: address.line1.trim(),
    line2: address.line2?.trim() || null,
    city: address.city.trim(),
    state: address.state.trim(),
    postalCode: address.postalCode.trim(),
    country: address.country
  }
}

function canonicalCheckoutFingerprint(input: StoreCheckoutRequestInput) {
  const quantities = new Map<string, number>()
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity)
  const canonical = {
    customer: {
      name: input.customer.name.trim(),
      email: input.customer.email.trim().toLowerCase(),
      phone: input.customer.phone || null
    },
    items: [...quantities.entries()]
      .map(([productId, quantity]) => ({ productId, quantity }))
      .sort((left, right) => left.productId.localeCompare(right.productId)),
    shippingAddress: canonicalShippingAddress(input.shippingAddress)
  }
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex')
}

function generateOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  return `GH-${date}-${randomBytes(6).toString('hex').toUpperCase()}`
}

function checkoutStartupMayBeInProgress(order: Order) {
  return order.paymentStatus === 'pending_payment' && !order.stripeCheckoutSessionId && Date.now() - order.createdAt.getTime() < 10_000
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function findOrderByIdempotencyKey(idempotencyKey: string) {
  for (;;) {
    const rows = await getDb().select().from(orders).where(eq(orders.idempotencyKey, idempotencyKey)).limit(1)
    const order = rows[0] ?? null
    if (!order || !checkoutStartupMayBeInProgress(order)) return order
    await sleep(100)
  }
}

async function existingCheckoutResult(existing: Order, checkoutPayloadHash: string) {
  if (existing.checkoutPayloadHash !== checkoutPayloadHash) {
    throw new ServiceError(409, 'idempotency_conflict', 'This submission key was already used with different checkout details.')
  }

  if (existing.paymentStatus === 'paid' && existing.stripeCheckoutSessionId) {
    return {
      checkoutUrl: `${getAppUrl()}/checkout/success?session_id=${encodeURIComponent(existing.stripeCheckoutSessionId)}`,
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      expiresAt: existing.checkoutExpiresAt?.toISOString() ?? null
    }
  }

  if (existing.paymentStatus !== 'pending_payment' || !existing.stripeCheckoutSessionId) {
    throw new ServiceError(409, 'checkout_no_longer_open', 'The original checkout session is no longer open. Start checkout again.')
  }

  const session = await retrieveCheckoutSession(existing.stripeCheckoutSessionId)
  if (session.status === 'complete') {
    return {
      checkoutUrl: `${getAppUrl()}/checkout/success?session_id=${encodeURIComponent(session.id)}`,
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      expiresAt: existing.checkoutExpiresAt?.toISOString() ?? null
    }
  }
  if (session.status === 'open' && session.url) {
    return {
      checkoutUrl: session.url,
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      expiresAt: existing.checkoutExpiresAt?.toISOString() ?? new Date(session.expires_at * 1000).toISOString()
    }
  }
  throw new ServiceError(409, 'checkout_no_longer_open', 'The original checkout session is no longer open. Start checkout again.')
}

export async function releaseOrderInventory(orderId: string, nextPaymentStatus: 'payment_expired' | 'payment_failed') {
  return getDb().transaction(async (tx) => {
    const claimed = await tx
      .update(orders)
      .set({ paymentStatus: nextPaymentStatus, inventoryReleasedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.paymentStatus, 'pending_payment'), isNull(orders.inventoryReleasedAt)))
      .returning({ id: orders.id })

    if (!claimed[0]) return false

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId))
    for (const item of [...items].sort((left, right) => (left.productId ?? '').localeCompare(right.productId ?? ''))) {
      if (!item.productId) continue
      await tx
        .update(products)
        .set({ inventoryCount: sql`${products.inventoryCount} + ${item.quantity}`, updatedAt: new Date() })
        .where(eq(products.id, item.productId))
    }

    await recordAuditEvent(tx, {
      orderId,
      eventType: 'store_inventory_released',
      metadata: { nextPaymentStatus }
    })
    return true
  })
}

async function compensateFailedCheckoutStartup(orderId: string, reason: string) {
  try {
    await releaseOrderInventory(orderId, 'payment_failed')
    await recordAuditEvent(getDb(), {
      orderId,
      eventType: 'store_checkout_creation_compensated',
      metadata: { reason }
    })
  } catch (error) {
    console.error('store_checkout_compensation_failed', {
      orderId,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }
}

export async function createStoreCheckout(input: StoreCheckoutRequestInput, account?: SafeUser | null) {
  const quote = await quoteCartForCheckout(input.items)
  const shippingAddress = canonicalShippingAddress(input.shippingAddress)
  const checkoutPayloadHash = canonicalCheckoutFingerprint(input)
  const existing = await findOrderByIdempotencyKey(input.idempotencyKey)
  if (existing) return existingCheckoutResult(existing, checkoutPayloadHash)

  const { checkoutExpiresAt } = checkoutExpiryTimes()
  const order = await getDb().transaction(async (tx) => {
    const insertedOrders = await tx
      .insert(orders)
      .values({
        orderNumber: generateOrderNumber(),
        userId: account?.id ?? null,
        customerName: input.customer.name.trim(),
        customerEmail: input.customer.email.trim().toLowerCase(),
        customerPhone: input.customer.phone || null,
        shippingAddress,
        paymentStatus: 'pending_payment',
        fulfillmentStatus: 'unfulfilled',
        subtotalCents: quote.subtotalCents,
        shippingCents: quote.shippingCents,
        totalCents: quote.totalCents,
        currency: quote.currency,
        checkoutPayloadHash,
        idempotencyKey: input.idempotencyKey,
        checkoutExpiresAt
      })
      .onConflictDoNothing({ target: orders.idempotencyKey })
      .returning()

    const insertedOrder = insertedOrders[0]
    if (!insertedOrder) return null

    for (const line of [...quote.lines].sort((left, right) => left.product.id.localeCompare(right.product.id))) {
      const updatedInventory = await tx
        .update(products)
        .set({ inventoryCount: sql`${products.inventoryCount} - ${line.quantity}`, updatedAt: new Date() })
        .where(
          and(
            eq(products.id, line.product.id),
            eq(products.active, true),
            eq(products.priceCents, line.product.priceCents),
            gte(products.inventoryCount, line.quantity)
          )
        )
        .returning({ id: products.id })

      if (!updatedInventory[0]) {
        throw new ServiceError(409, 'inventory_unavailable', `Insufficient inventory for ${line.product.name}.`)
      }
    }

    await tx.insert(orderItems).values(
      quote.lines.map((line) => ({
        orderId: insertedOrder.id,
        productId: line.product.id,
        productName: line.product.name,
        productSlug: line.product.slug,
        imagePath: line.product.imagePath,
        unitPriceCents: line.product.priceCents,
        quantity: line.quantity,
        lineTotalCents: line.lineTotalCents
      }))
    )

    await recordAuditEvent(tx, {
      orderId: insertedOrder.id,
      eventType: 'store_order_pending_payment_created',
      metadata: { itemCount: quote.lines.length, totalCents: quote.totalCents }
    })
    return insertedOrder
  })

  if (!order) {
    const raced = await findOrderByIdempotencyKey(input.idempotencyKey)
    if (raced) return existingCheckoutResult(raced, checkoutPayloadHash)
    throw new ServiceError(500, 'checkout_create_failed', 'The order could not be created. Please try again.')
  }

  let session
  try {
    session = await createStoreCheckoutSession({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: {
        name: shippingAddress.name,
        line1: shippingAddress.line1,
        ...(shippingAddress.line2 ? { line2: shippingAddress.line2 } : {}),
        city: shippingAddress.city,
        state: shippingAddress.state,
        postalCode: shippingAddress.postalCode,
        country: shippingAddress.country
      },
      lines: quote.lines.map((line) => ({
        productId: line.product.id,
        productName: line.product.name,
        quantity: line.quantity,
        unitPriceCents: line.product.priceCents
      })),
      shippingCents: quote.shippingCents,
      checkoutExpiresAt,
      idempotencyKey: input.idempotencyKey
    })
    if (!session.url) throw new Error('Stripe did not return a hosted checkout URL')
  } catch (error) {
    await compensateFailedCheckoutStartup(order.id, error instanceof Error ? error.name : 'unknown')
    throw new ServiceError(502, 'payment_startup_failed', 'Secure payment could not be started. Your card was not charged; please try again.')
  }

  try {
    await getDb()
      .update(orders)
      .set({ stripeCheckoutSessionId: session.id, updatedAt: new Date() })
      .where(eq(orders.id, order.id))
  } catch (error) {
    console.error('store_checkout_session_link_failed', {
      orderId: order.id,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
  }

  return {
    checkoutUrl: session.url,
    orderId: order.id,
    orderNumber: order.orderNumber,
    expiresAt: checkoutExpiresAt.toISOString()
  }
}
