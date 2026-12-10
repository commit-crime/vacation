import 'server-only'

import type { DbClient, DbTransaction } from '@/lib/server/db/client'
import { auditEvents } from '@/lib/server/db/schema'

type AuditDb = Pick<DbClient, 'insert'> | Pick<DbTransaction, 'insert'>

export async function recordAuditEvent(
  db: AuditDb,
  input: {
    reservationId?: string | null
    eventType: string
    metadata?: Record<string, unknown>
  }
) {
  await db.insert(auditEvents).values({
    reservationId: input.reservationId ?? null,
    eventType: input.eventType,
    metadata: input.metadata ?? {}
  })
}
