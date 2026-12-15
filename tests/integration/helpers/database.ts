import EmbeddedPostgres from 'embedded-postgres'
import { mkdtempSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll } from 'vitest'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type * as schema from '@/lib/server/db/schema'

export const integrationDatabaseUrl = process.env.TEST_DATABASE_URL
export const integrationTestsEnabled = true

export type IntegrationDb = NodePgDatabase<typeof schema>

const embeddedClusters: EmbeddedPostgres[] = []

async function freePort() {
  const server = net.createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Unable to allocate embedded PostgreSQL port')
  const port = address.port
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  return port
}

async function startEmbeddedPostgres() {
  const port = await freePort()
  const cluster = new EmbeddedPostgres({
    databaseDir: mkdtempSync(path.join(tmpdir(), 'vacation-integration-pg-')),
    user: 'postgres',
    password: 'password',
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => undefined,
    onError: () => undefined
  })
  embeddedClusters.push(cluster)
  await cluster.initialise()
  await cluster.start()
  return `postgresql://postgres:password@127.0.0.1:${port}/postgres`
}

afterAll(async () => {
  const globalForDatabase = globalThis as { __vacationPool?: { end: () => Promise<void> }; __vacationDb?: unknown }
  if (globalForDatabase.__vacationPool) await globalForDatabase.__vacationPool.end()
  delete globalForDatabase.__vacationPool
  delete globalForDatabase.__vacationDb
  while (embeddedClusters.length > 0) {
    const cluster = embeddedClusters.pop()
    if (cluster) await cluster.stop()
  }
})

export async function setupIntegrationDatabase(): Promise<IntegrationDb> {
  const connectionString = integrationDatabaseUrl ?? (await startEmbeddedPostgres())
  if (integrationDatabaseUrl) {
    const databaseName = new URL(connectionString).pathname
    if (!/test|integration/i.test(databaseName)) {
      throw new Error('TEST_DATABASE_URL must point to a disposable database whose name includes test or integration')
    }
  }
  process.env.DATABASE_URL = connectionString
  const [{ getDb }, { migrate }] = await Promise.all([
    import('@/lib/server/db/client'),
    import('drizzle-orm/node-postgres/migrator')
  ])
  const db = getDb()
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'lib/server/db/migrations') })
  return db
}

export async function cleanIntegrationDatabase(db: IntegrationDb) {
  const {
    auditEvents,
    authSessions,
    emailVerificationTokens,
    orderItems,
    orders,
    processedStripeEvents,
    products,
    rateLimitWindows,
    reservations,
    users
  } = await import('@/lib/server/db/schema')
  await db.delete(auditEvents)
  await db.delete(processedStripeEvents)
  await db.delete(orderItems)
  await db.delete(orders)
  await db.delete(authSessions)
  await db.delete(emailVerificationTokens)
  await db.delete(users)
  await db.delete(products)
  await db.delete(rateLimitWindows)
  await db.delete(reservations)
}

export function productInsertFixture(overrides: Partial<import('@/lib/server/db/schema').NewProduct> = {}) {
  return {
    slug: `test-product-${crypto.randomUUID().slice(0, 8)}`,
    name: 'Integration Test Product',
    summary: 'A test product with enough summary length.',
    description: 'A test product description that is comfortably long enough for validation.',
    category: 'Test goods',
    imagePath: '/media/products/weekender-bag.svg',
    imageAlt: 'Integration product image',
    priceCents: 2500,
    compareAtPriceCents: null,
    inventoryCount: 10,
    active: true,
    featured: false,
    ...overrides
  }
}

export function reservationInsertFixture(input: {
  offeringId: string
  offeringTitle: string
  offeringType: 'package' | 'rental'
  departureId?: string | null
  startDate: string
  endDate: string
  guestCount: number
  status?: 'held' | 'confirmed' | 'expired' | 'cancelled_refund_pending' | 'cancelled_refunded' | 'cancelled_refund_failed' | 'cancelled_no_refund'
  amountTotalCents: number
  timezone: string
  idempotencyKey?: string
  holdExpiresAt?: Date | null
  cancellationPolicySnapshot?: unknown
  stripePaymentIntentId?: string | null
  cancellationTokenHash?: string | null
  cancellationTokenCiphertext?: string | null
}) {
  return {
    offeringId: input.offeringId,
    offeringTitle: input.offeringTitle,
    destination: 'Integration destination',
    offeringType: input.offeringType,
    departureId: input.departureId ?? null,
    startDate: input.startDate,
    endDate: input.endDate,
    guestCount: input.guestCount,
    status: input.status ?? 'confirmed',
    holdExpiresAt: input.holdExpiresAt ?? null,
    customerName: 'Integration Test',
    customerEmail: 'integration@example.com',
    customerPhone: null,
    amountTotalCents: input.amountTotalCents,
    priceSnapshot: {
      currency: 'usd',
      unitAmountCents: input.amountTotalCents,
      quantity: 1,
      fixedFeeCents: 0,
      subtotalCents: input.amountTotalCents,
      totalCents: input.amountTotalCents,
      label: 'Integration fixture'
    },
    amountRefundedCents: 0,
    currency: 'usd',
    stripePaymentIntentId: input.stripePaymentIntentId ?? null,
    cancellationTokenHash: input.cancellationTokenHash ?? null,
    cancellationTokenCiphertext: input.cancellationTokenCiphertext ?? null,
    cancellationPolicySnapshot: input.cancellationPolicySnapshot ?? { mode: 'full_before_cutoff', cutoffDays: 14 },
    policyAcknowledgedAt: new Date(),
    timezone: input.timezone,
    idempotencyKey: input.idempotencyKey ?? crypto.randomUUID()
  }
}
