import 'server-only'

import { and, eq, lt, lte } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { rateLimitWindows, reservations } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'

export async function expireDueHolds(now = new Date()) {
  return getDb().transaction(async (tx) => {
    const expired = await tx
      .update(reservations)
      .set({ status: 'expired', updatedAt: now })
      .where(and(eq(reservations.status, 'held'), lte(reservations.holdExpiresAt, now)))
      .returning({ id: reservations.id, offeringId: reservations.offeringId })

    for (const reservation of expired) {
      await recordAuditEvent(tx, {
        reservationId: reservation.id,
        eventType: 'reservation_hold_expired',
        metadata: { source: 'scheduled_cleanup', offeringId: reservation.offeringId }
      })
    }

    const deletedRateLimits = await tx.delete(rateLimitWindows).where(lt(rateLimitWindows.expiresAt, now)).returning({ key: rateLimitWindows.key })

    return { expiredCount: expired.length, deletedRateLimitWindowCount: deletedRateLimits.length, inspectedAt: now.toISOString() }
  })
}
