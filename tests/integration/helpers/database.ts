import path from 'node:path'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type * as schema from '@/lib/server/db/schema'

export const integrationDatabaseUrl = process.env.TEST_DATABASE_URL
export const integrationTestsEnabled = Boolean(integrationDatabaseUrl)

export type IntegrationDb = NodePgDatabase<typeof schema>

export async function setupIntegrationDatabase(): Promise<IntegrationDb> {
  if (!integrationDatabaseUrl) throw new Error('TEST_DATABASE_URL is required for integration tests')
  const databaseName = new URL(integrationDatabaseUrl).pathname
  if (!/test|integration/i.test(databaseName)) {
    throw new Error('TEST_DATABASE_URL must point to a disposable database whose name includes test or integration')
  }
  process.env.DATABASE_URL = integrationDatabaseUrl
  const [{ getDb }, { migrate }] = await Promise.all([
    import('@/lib/server/db/client'),
    import('drizzle-orm/node-postgres/migrator')
  ])
  const db = getDb()
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'lib/server/db/migrations') })
  return db
}

export async function cleanIntegrationDatabase(db: IntegrationDb) {
  const { auditEvents, processedStripeEvents, rateLimitWindows, reservations } = await import('@/lib/server/db/schema')
  await db.delete(auditEvents)
  await db.delete(processedStripeEvents)
  await db.delete(rateLimitWindows)
  await db.delete(reservations)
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
