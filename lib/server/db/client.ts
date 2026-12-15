import 'server-only'

import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from '@/lib/server/db/schema'

type Database = NodePgDatabase<typeof schema>

type GlobalWithDatabase = typeof globalThis & {
  __vacationPool?: Pool
  __vacationDb?: Database
}

const globalForDatabase = globalThis as GlobalWithDatabase

export function getDatabaseUrl() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not configured')
  return url
}

export function getPool() {
  if (!globalForDatabase.__vacationPool) {
    globalForDatabase.__vacationPool = new Pool({
      connectionString: getDatabaseUrl(),
      max: 5,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined
    })
    globalForDatabase.__vacationPool.on('error', (error) => {
      console.error('postgres_idle_client_error', { errorType: error.name })
    })
  }
  return globalForDatabase.__vacationPool
}

export function getDb() {
  if (!globalForDatabase.__vacationDb) {
    globalForDatabase.__vacationDb = drizzle(getPool(), { schema })
  }
  return globalForDatabase.__vacationDb
}

export type DbClient = ReturnType<typeof getDb>
export type DbTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0]
