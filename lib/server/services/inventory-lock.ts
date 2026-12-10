import 'server-only'

import { sql } from 'drizzle-orm'
import type { DbTransaction } from '@/lib/server/db/client'

export async function acquireInventoryLock(tx: Pick<DbTransaction, 'execute'>, inventoryKey: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${inventoryKey}, 0))`)
}
