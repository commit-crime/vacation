import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('admin customer directory integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.unstubAllEnvs()
  })

  async function insertUser(input: { email: string; name?: string; role?: 'customer' | 'admin'; verified?: boolean }) {
    const { users } = await import('@/lib/server/db/schema')
    const rows = await db.insert(users).values({
      name: input.name ?? 'Integration Customer',
      email: input.email,
      passwordHash: 'scrypt:test',
      role: input.role ?? 'customer',
      emailVerifiedAt: input.verified === false ? null : new Date()
    }).returning()
    const user = rows[0]
    if (!user) throw new Error('User fixture was not created')
    return user
  }

  async function insertOrder(input: {
    email: string
    orderNumber: string
    userId?: string | null
    paymentStatus?: 'pending_payment' | 'paid' | 'payment_expired' | 'payment_failed' | 'payment_review' | 'refunded'
    totalCents?: number
    amountRefundedCents?: number
    customerName?: string
    customerPhone?: string | null
  }) {
    const { orders } = await import('@/lib/server/db/schema')
    const rows = await db.insert(orders).values({
      orderNumber: input.orderNumber,
      userId: input.userId ?? null,
      customerName: input.customerName ?? 'Integration Customer',
      customerEmail: input.email,
      customerPhone: input.customerPhone ?? null,
      paymentStatus: input.paymentStatus ?? 'paid',
      fulfillmentStatus: 'unfulfilled',
      subtotalCents: input.totalCents ?? 2500,
      shippingCents: 0,
      totalCents: input.totalCents ?? 2500,
      amountRefundedCents: input.amountRefundedCents ?? 0,
      checkoutPayloadHash: `hash-${input.orderNumber}`,
      idempotencyKey: crypto.randomUUID()
    }).returning()
    return rows[0]
  }

  it('combines registered accounts and guest checkout emails with per-customer order summaries', async () => {
    const { listCustomersForAdmin } = await import('@/lib/server/services/admin-customers')
    const registered = await insertUser({ email: 'registered@example.com', name: 'Registered Customer' })
    await insertUser({ email: 'empty@example.com', name: 'No Orders Yet' })

    await insertOrder({
      email: 'registered@example.com',
      orderNumber: 'GH-REGISTERED-PAID',
      userId: registered.id,
      paymentStatus: 'paid',
      totalCents: 5000,
      amountRefundedCents: 1000,
      customerPhone: '+1 555 0100'
    })
    await insertOrder({
      email: 'registered@example.com',
      orderNumber: 'GH-REGISTERED-PENDING',
      userId: registered.id,
      paymentStatus: 'pending_payment',
      totalCents: 3000
    })
    await insertOrder({
      email: 'guest@example.com',
      orderNumber: 'GH-GUEST-PAID',
      paymentStatus: 'paid',
      totalCents: 2000,
      customerName: 'Guest Buyer',
      customerPhone: '+1 555 0199'
    })

    const customers = await listCustomersForAdmin()
    const registeredCustomer = customers.find((customer) => customer.email === 'registered@example.com')
    const emptyCustomer = customers.find((customer) => customer.email === 'empty@example.com')
    const guestCustomer = customers.find((customer) => customer.email === 'guest@example.com')

    expect(registeredCustomer).toMatchObject({
      name: 'Registered Customer',
      accountUserId: registered.id,
      emailVerified: true,
      orderCount: 2,
      paidOrderCount: 1,
      collectedCents: 4000,
      phone: '+1 555 0100'
    })
    expect(registeredCustomer?.orders.map((order) => order.orderNumber).sort()).toEqual(['GH-REGISTERED-PAID', 'GH-REGISTERED-PENDING'])

    expect(emptyCustomer).toMatchObject({ name: 'No Orders Yet', orderCount: 0, collectedCents: 0 })
    expect(guestCustomer).toMatchObject({
      name: 'Guest Buyer',
      accountUserId: null,
      emailVerified: false,
      orderCount: 1,
      paidOrderCount: 1,
      collectedCents: 2000,
      phone: '+1 555 0199'
    })
  })


  it('bootstraps a verified admin account through the CLI using the configured admin boundary', async () => {
    const { execFile } = await import('node:child_process')
    const { promisify } = await import('node:util')
    const execFileAsync = promisify(execFile)
    const { users } = await import('@/lib/server/db/schema')
    const { verifyPassword } = await import('@/lib/server/services/password')
    const env = { ...process.env, ADMIN_EMAILS: 'owner@example.com' }

    const first = await execFileAsync('bun', ['scripts/create-admin.ts', 'owner@example.com', 'Store Owner'], {
      cwd: process.cwd(),
      env,
      timeout: 20_000,
      maxBuffer: 1024 * 1024
    })
    expect(first.stdout).toContain('Admin account created.')
    const password = first.stdout.match(/Generated password: (\S+)/)?.[1]
    expect(password).toBeTruthy()

    const rows = await db.select().from(users)
    const admin = rows.find((user) => user.email === 'owner@example.com')
    expect(admin).toMatchObject({ name: 'Store Owner', role: 'admin' })
    expect(admin?.emailVerifiedAt).not.toBeNull()
    expect(await verifyPassword(password ?? '', admin?.passwordHash ?? '')).toBe(true)

    const second = await execFileAsync('bun', ['scripts/create-admin.ts', 'owner@example.com'], {
      cwd: process.cwd(),
      env,
      timeout: 20_000,
      maxBuffer: 1024 * 1024
    })
    expect(second.stdout).toContain('Existing account confirmed as a verified admin.')
    expect(second.stdout).not.toContain('Generated password:')
  })

  it('uses ADMIN_EMAILS plus verification as the displayed effective admin boundary', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'owner@example.com')
    const { listCustomersForAdmin } = await import('@/lib/server/services/admin-customers')
    await insertUser({ email: 'owner@example.com', role: 'customer', verified: true })
    await insertUser({ email: 'stale-admin@example.com', role: 'admin', verified: true })
    await insertUser({ email: 'unverified-owner@example.com', role: 'admin', verified: false })

    const customers = await listCustomersForAdmin()
    expect(customers.find((customer) => customer.email === 'owner@example.com')?.accountRole).toBe('admin')
    expect(customers.find((customer) => customer.email === 'stale-admin@example.com')?.accountRole).toBe('customer')
    expect(customers.find((customer) => customer.email === 'unverified-owner@example.com')?.accountRole).toBe('customer')
  })
})
