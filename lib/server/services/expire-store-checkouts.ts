import 'server-only'

import { and, eq, isNull, lt } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { authSessions, emailVerificationTokens, orders, rateLimitWindows } from '@/lib/server/db/schema'
import { retryPendingOrderConfirmationEmails } from '@/lib/server/services/email'
import { releaseOrderInventory } from '@/lib/server/services/store-checkout'

const CHECKOUT_EXPIRY_GRACE_MS = 15 * 60 * 1000

export async function expireDueStoreCheckouts(now = new Date()) {
  const releaseAfter = new Date(now.getTime() - CHECKOUT_EXPIRY_GRACE_MS)
  const dueOrders = await getDb()
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.paymentStatus, 'pending_payment'), isNull(orders.inventoryReleasedAt), lt(orders.checkoutExpiresAt, releaseAfter)))
    .limit(100)

  let expiredCount = 0
  for (const order of dueOrders) {
    if (await releaseOrderInventory(order.id, 'payment_expired')) expiredCount += 1
  }

  const [deletedRateLimits, deletedSessions, deletedVerificationTokens] = await Promise.all([
    getDb().delete(rateLimitWindows).where(lt(rateLimitWindows.expiresAt, now)).returning({ key: rateLimitWindows.key }),
    getDb().delete(authSessions).where(lt(authSessions.expiresAt, now)).returning({ id: authSessions.id }),
    getDb().delete(emailVerificationTokens).where(lt(emailVerificationTokens.expiresAt, now)).returning({ id: emailVerificationTokens.id })
  ])

  let orderConfirmationRetries = { scanned: 0, attempted: 0 }
  try {
    orderConfirmationRetries = await retryPendingOrderConfirmationEmails(now)
  } catch (error) {
    console.error('order_confirmation_retry_scan_failed', { errorType: error instanceof Error ? error.name : 'unknown' })
  }

  return {
    scanned: dueOrders.length,
    expiredCount,
    orderConfirmationRetryScanCount: orderConfirmationRetries.scanned,
    orderConfirmationRetryAttemptCount: orderConfirmationRetries.attempted,
    deletedRateLimitWindowCount: deletedRateLimits.length,
    deletedExpiredSessionCount: deletedSessions.length,
    deletedExpiredVerificationTokenCount: deletedVerificationTokens.length
  }
}
