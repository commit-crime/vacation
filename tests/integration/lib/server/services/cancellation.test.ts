import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanIntegrationDatabase, integrationTestsEnabled, setupIntegrationDatabase, type IntegrationDb } from '@/tests/integration/helpers/database'

let db: IntegrationDb

describe.skipIf(!integrationTestsEnabled)('customer authentication and order visibility integration', () => {
  beforeAll(async () => {
    db = await setupIntegrationDatabase()
  })

  beforeEach(async () => {
    await cleanIntegrationDatabase(db)
    vi.unstubAllEnvs()
  })

  const password = 'CorrectHorse123'

  async function createUser(email = `customer-${crypto.randomUUID()}@example.com`) {
    const { createUserAccount } = await import('@/lib/server/services/auth')
    const user = await createUserAccount({ name: 'Integration Customer', email, password })
    if (!user) throw new Error('User fixture was not created')
    return user
  }

  it('creates accounts with hashed passwords, authenticates correct credentials, and rejects wrong credentials', async () => {
    const { authenticateUser } = await import('@/lib/server/services/auth')
    const email = 'customer@example.com'
    const user = await createUser(email)

    expect(user.passwordHash).not.toBe(password)
    expect(user.passwordHash.startsWith('scrypt:v1:')).toBe(true)
    expect((await authenticateUser({ email, password }))?.id).toBe(user.id)
    expect(await authenticateUser({ email, password: 'WrongPassword123' })).toBeNull()
    expect(await authenticateUser({ email: 'missing@example.com', password })).toBeNull()
  })

  it('does not duplicate account emails and initially creates configured admins as unverified customers', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'owner@example.com')
    const { createUserAccount } = await import('@/lib/server/services/auth')
    const admin = await createUserAccount({ name: 'Store Owner', email: 'OWNER@example.com', password })
    const duplicate = await createUserAccount({ name: 'Duplicate', email: 'owner@example.com', password })

    expect(admin?.role).toBe('customer')
    expect(admin?.email).toBe('owner@example.com')
    expect(duplicate).toBeNull()

    const raced = await Promise.all([
      createUserAccount({ name: 'Race One', email: 'race@example.com', password }),
      createUserAccount({ name: 'Race Two', email: 'race@example.com', password })
    ])
    expect(raced.filter(Boolean)).toHaveLength(1)

    const customer = await createUser('regular@example.com')
    expect(customer.role).toBe('customer')
  })

  it('grants admin access only after verification and uses ADMIN_EMAILS as the ongoing boundary', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'owner@example.com')
    const { authenticateUser, consumeEmailVerificationToken, createAuthSession, createEmailVerificationToken, getUserForSessionToken, safeUser } = await import('@/lib/server/services/auth')
    const user = await createUser('owner@example.com')
    expect(safeUser(user).role).toBe('customer')

    const verificationToken = await createEmailVerificationToken(user.id)
    const verifiedUser = await consumeEmailVerificationToken(verificationToken)
    if (!verifiedUser) throw new Error('Verification fixture failed')
    expect(verifiedUser.role).toBe('admin')
    expect(safeUser(verifiedUser).role).toBe('admin')
    const session = await createAuthSession(verifiedUser.id)

    vi.stubEnv('ADMIN_EMAILS', '')
    const sessionUser = await getUserForSessionToken(session.token)
    if (!sessionUser) throw new Error('Session fixture failed')
    expect(safeUser(sessionUser).role).toBe('customer')
    expect((await authenticateUser({ email: 'owner@example.com', password }))?.role).toBe('customer')
  })

  it('creates opaque database sessions and invalidates them on logout', async () => {
    const { createAuthSession, deleteAuthSession, getUserForSessionToken } = await import('@/lib/server/services/auth')
    const { authSessions } = await import('@/lib/server/db/schema')
    const user = await createUser()

    const session = await createAuthSession(user.id)
    expect(session.token.length).toBeGreaterThan(30)
    const rows = await db.select().from(authSessions)
    expect(rows[0]?.tokenHash).not.toBe(session.token)
    expect((await getUserForSessionToken(session.token))?.id).toBe(user.id)

    await deleteAuthSession(session.token)
    expect(await getUserForSessionToken(session.token)).toBeNull()
  })

  it('consumes email verification tokens only once and does not store them in plaintext', async () => {
    const { consumeEmailVerificationToken, createEmailVerificationToken } = await import('@/lib/server/services/auth')
    const { emailVerificationTokens } = await import('@/lib/server/db/schema')
    const user = await createUser()

    const token = await createEmailVerificationToken(user.id)
    const tokenRows = await db.select().from(emailVerificationTokens)
    expect(tokenRows[0]?.tokenHash).not.toBe(token)

    const verified = await consumeEmailVerificationToken(token)
    expect(verified?.id).toBe(user.id)
    expect(verified?.emailVerifiedAt).not.toBeNull()
    expect(await consumeEmailVerificationToken(token)).toBeNull()

    const concurrentToken = await createEmailVerificationToken(user.id)
    const concurrentResults = await Promise.all([
      consumeEmailVerificationToken(concurrentToken),
      consumeEmailVerificationToken(concurrentToken)
    ])
    expect(concurrentResults.filter(Boolean)).toHaveLength(1)
  })


  it('updates customer profile contact and default shipping details with patch semantics', async () => {
    const { updateUserProfile } = await import('@/lib/server/services/auth')
    const user = await createUser('profile@example.com')

    const updated = await updateUserProfile(user.id, {
      name: 'Updated Customer',
      phone: '+1 555 0100',
      shippingAddress: {
        name: 'Updated Customer',
        line1: '100 Test Street',
        line2: ' Unit 4 ',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      }
    })

    expect(updated).toMatchObject({
      name: 'Updated Customer',
      phone: '+1 555 0100',
      shippingAddress: {
        name: 'Updated Customer',
        line1: '100 Test Street',
        line2: 'Unit 4',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      }
    })

    const preserved = await updateUserProfile(user.id, { name: 'Renamed Customer' })
    expect(preserved.name).toBe('Renamed Customer')
    expect(preserved.phone).toBe('+1 555 0100')
    expect(preserved.shippingAddress).toMatchObject({ line1: '100 Test Street', postalCode: '78701' })

    const cleared = await updateUserProfile(user.id, { name: 'Renamed Customer', phone: null, shippingAddress: null })
    expect(cleared.phone).toBeNull()
    expect(cleared.shippingAddress).toBeNull()
  })

  it('deletes accounts only with the correct password, invalidates sessions/tokens, and preserves operational order rows', async () => {
    const { createAuthSession, createEmailVerificationToken, deleteUserAccount, getUserForSessionToken } = await import('@/lib/server/services/auth')
    const { authSessions, auditEvents, emailVerificationTokens, orders, users } = await import('@/lib/server/db/schema')
    const { eq } = await import('drizzle-orm')
    const user = await createUser('delete-me@example.com')
    const session = await createAuthSession(user.id)
    await createEmailVerificationToken(user.id)
    const orderRows = await db.insert(orders).values({
      orderNumber: 'GH-DELETE-ACCOUNT',
      userId: user.id,
      customerName: 'Delete Me',
      customerEmail: 'delete-me@example.com',
      paymentStatus: 'paid',
      fulfillmentStatus: 'fulfilled',
      subtotalCents: 2500,
      shippingCents: 0,
      totalCents: 2500,
      checkoutPayloadHash: 'delete-account-hash',
      idempotencyKey: crypto.randomUUID()
    }).returning()
    const order = orderRows[0]
    if (!order) throw new Error('Order fixture was not created')

    await expect(deleteUserAccount(user.id, 'WrongPassword123')).rejects.toMatchObject({ code: 'invalid_credentials' })
    expect(await getUserForSessionToken(session.token)).not.toBeNull()

    await expect(deleteUserAccount(user.id, password)).resolves.toBe(true)
    expect(await getUserForSessionToken(session.token)).toBeNull()
    expect(await db.select().from(users).where(eq(users.id, user.id))).toHaveLength(0)
    expect(await db.select().from(authSessions).where(eq(authSessions.userId, user.id))).toHaveLength(0)
    expect(await db.select().from(emailVerificationTokens).where(eq(emailVerificationTokens.userId, user.id))).toHaveLength(0)

    const remainingOrders = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1)
    expect(remainingOrders[0]).toMatchObject({ userId: null, customerEmail: 'delete-me@example.com', paymentStatus: 'paid' })
    const deletionAuditRows = await db.select().from(auditEvents).where(eq(auditEvents.userId, user.id))
    expect(deletionAuditRows.some((event) => event.eventType === 'customer_account_deleted')).toBe(true)
  })

  it('shows email-matched guest orders only after the account email is verified', async () => {
    const { consumeEmailVerificationToken, createEmailVerificationToken, safeUser } = await import('@/lib/server/services/auth')
    const { listOrdersForUser } = await import('@/lib/server/services/orders')
    const { orders } = await import('@/lib/server/db/schema')
    const user = await createUser('visible@example.com')

    async function insertOrder(input: { userId?: string | null; email: string; orderNumber: string }) {
      const rows = await db.insert(orders).values({
        orderNumber: input.orderNumber,
        userId: input.userId ?? null,
        customerName: 'Integration Customer',
        customerEmail: input.email,
        paymentStatus: 'paid',
        fulfillmentStatus: 'unfulfilled',
        subtotalCents: 2500,
        shippingCents: 0,
        totalCents: 2500,
        checkoutPayloadHash: `hash-${input.orderNumber}`,
        idempotencyKey: crypto.randomUUID()
      }).returning()
      return rows[0]
    }

    await insertOrder({ userId: user.id, email: 'visible@example.com', orderNumber: 'GH-TEST-ACCOUNT' })
    await insertOrder({ userId: null, email: 'visible@example.com', orderNumber: 'GH-TEST-GUEST' })
    await insertOrder({ userId: null, email: 'other@example.com', orderNumber: 'GH-TEST-OTHER' })

    const unverifiedOrders = await listOrdersForUser(safeUser(user))
    expect(unverifiedOrders.map((order) => order.orderNumber)).toEqual(['GH-TEST-ACCOUNT'])

    const token = await createEmailVerificationToken(user.id)
    const verifiedUser = await consumeEmailVerificationToken(token)
    if (!verifiedUser) throw new Error('Verification fixture failed')
    const verifiedOrders = await listOrdersForUser(safeUser(verifiedUser))
    expect(verifiedOrders.map((order) => order.orderNumber).sort()).toEqual(['GH-TEST-ACCOUNT', 'GH-TEST-GUEST'])
    expect(verifiedOrders.map((order) => order.orderNumber)).not.toContain('GH-TEST-OTHER')
  })
})
