import 'server-only'

import { cache } from 'react'
import { randomBytes, createHash } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getAdminEmails } from '@/lib/server/config/site'
import { getDb } from '@/lib/server/db/client'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { authSessions, emailVerificationTokens, users, type User } from '@/lib/server/db/schema'
import { ServiceError } from '@/lib/server/services/http'
import { hashPassword, verifyPassword } from '@/lib/server/services/password'
import type { LoginRequestInput, ProfileUpdateRequestInput, SignupRequestInput } from '@/lib/shared/schemas/auth'
import type { SafeUser, ShippingAddressDTO } from '@/lib/shared/types/store'
import { shippingAddressFromJson } from '@/lib/shared/utils/shipping-address'

export const SESSION_COOKIE_NAME = 'golden_hour_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000
const DUMMY_PASSWORD_HASH = 'scrypt:v1:16384:8:1:_9YJoVSpbJm7DlIJhgjuOA:gcizF1u454wAXSewsomLcI7U9vaN0Ind1DtiiEwFxDKtIBuMYy3sxmMNEMpsOg0xsMJzfbTRwg8t4jq5yk2Emw'

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export function safeUser(user: User): SafeUser {
  const verifiedConfiguredAdmin = Boolean(user.emailVerifiedAt) && getAdminEmails().includes(normalizeEmail(user.email))
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: verifiedConfiguredAdmin ? 'admin' : 'customer',
    emailVerified: Boolean(user.emailVerifiedAt),
    phone: user.phone,
    shippingAddress: shippingAddressFromJson(user.shippingAddress)
  }
}

function hashSessionToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export async function createUserAccount(input: SignupRequestInput) {
  const email = normalizeEmail(input.email)
  const passwordHash = await hashPassword(input.password)
  const rows = await getDb()
    .insert(users)
    .values({ name: input.name.trim(), email, passwordHash, role: 'customer' })
    .onConflictDoNothing({ target: users.email })
    .returning()
  return rows[0] ?? null
}

export async function authenticateUser(input: LoginRequestInput) {
  const email = normalizeEmail(input.email)
  const rows = await getDb().select().from(users).where(eq(users.email, email)).limit(1)
  const user = rows[0]
  const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH)
  if (!user || !passwordMatches) return null

  const shouldBeAdmin = Boolean(user.emailVerifiedAt) && getAdminEmails().includes(email)
  const nextRole = shouldBeAdmin ? 'admin' as const : 'customer' as const
  const updated = await getDb()
    .update(users)
    .set({ lastLoginAt: new Date(), role: nextRole, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning()
  return updated[0] ?? { ...user, role: nextRole }
}

export async function createAuthSession(userId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await getDb().insert(authSessions).values({ userId, tokenHash: hashSessionToken(token), expiresAt })
  return { token, expiresAt }
}

export async function getUserForSessionToken(token: string | undefined) {
  if (!token) return null
  const rows = await getDb()
    .select({ user: users, session: authSessions })
    .from(authSessions)
    .innerJoin(users, eq(users.id, authSessions.userId))
    .where(and(eq(authSessions.tokenHash, hashSessionToken(token)), gt(authSessions.expiresAt, new Date())))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  return row.user
}

export async function deleteAuthSession(token: string | undefined) {
  if (!token) return
  await getDb().delete(authSessions).where(eq(authSessions.tokenHash, hashSessionToken(token)))
}

export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const user = await getUserForSessionToken(token)
  return user ? safeUser(user) : null
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) throw new ServiceError(401, 'authentication_required', 'Log in to continue.')
  return user
}

export async function requireAdminUser() {
  const user = await requireUser()
  if (user.role !== 'admin') throw new ServiceError(403, 'admin_required', 'This action requires an administrator account.')
  return user
}

export async function requireAccountPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/account')
  return user
}

export async function requireAdminPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/admin')
  if (user.role !== 'admin') redirect('/account')
  return user
}


function normalizeProfileShippingAddress(input: ProfileUpdateRequestInput['shippingAddress']): ShippingAddressDTO | null {
  if (!input) return null
  const address = {
    name: input.name?.trim() || null,
    line1: input.line1?.trim() || null,
    line2: input.line2?.trim() || null,
    city: input.city?.trim() || null,
    state: input.state?.trim() || null,
    postalCode: input.postalCode?.trim() || null,
    country: input.country?.trim() || null
  }
  return Object.values(address).some(Boolean) ? address : null
}

export async function updateUserProfile(userId: string, input: ProfileUpdateRequestInput) {
  return getDb().transaction(async (tx) => {
    const existingRows = await tx.select().from(users).where(eq(users.id, userId)).limit(1).for('update')
    const existing = existingRows[0]
    if (!existing) throw new ServiceError(404, 'account_not_found', 'The account could not be found.')

    const nextPhone = input.phone === undefined ? existing.phone : input.phone?.trim() || null
    const nextShippingAddress = input.shippingAddress === undefined
      ? shippingAddressFromJson(existing.shippingAddress)
      : normalizeProfileShippingAddress(input.shippingAddress)
    const nextName = input.name.trim()

    const updatedRows = await tx
      .update(users)
      .set({ name: nextName, phone: nextPhone, shippingAddress: nextShippingAddress, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning()
    const updated = updatedRows[0]
    if (!updated) throw new ServiceError(404, 'account_not_found', 'The account could not be found.')

    await recordAuditEvent(tx, {
      userId,
      eventType: 'customer_profile_updated',
      metadata: {
        nameChanged: nextName !== existing.name,
        phoneChanged: nextPhone !== existing.phone,
        shippingAddressChanged: JSON.stringify(nextShippingAddress) !== JSON.stringify(shippingAddressFromJson(existing.shippingAddress))
      }
    })
    return safeUser(updated)
  })
}

export async function deleteUserAccount(userId: string, password: string) {
  return getDb().transaction(async (tx) => {
    const existingRows = await tx.select().from(users).where(eq(users.id, userId)).limit(1).for('update')
    const existing = existingRows[0]
    if (!existing) throw new ServiceError(404, 'account_not_found', 'The account could not be found.')

    const passwordMatches = await verifyPassword(password, existing.passwordHash)
    if (!passwordMatches) throw new ServiceError(401, 'invalid_credentials', 'The password is incorrect.')

    await recordAuditEvent(tx, {
      userId,
      eventType: 'customer_account_deleted',
      metadata: { orderRecordsPreservedForOperations: true }
    })
    await tx.delete(authSessions).where(eq(authSessions.userId, userId))
    await tx.delete(emailVerificationTokens).where(eq(emailVerificationTokens.userId, userId))
    const deleted = await tx.delete(users).where(eq(users.id, userId)).returning({ id: users.id })
    if (!deleted[0]) throw new ServiceError(404, 'account_not_found', 'The account could not be found.')
    return true
  })
}

export async function createEmailVerificationToken(userId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS)
  await getDb().transaction(async (tx) => {
    await tx
      .update(emailVerificationTokens)
      .set({ consumedAt: new Date() })
      .where(and(eq(emailVerificationTokens.userId, userId), isNull(emailVerificationTokens.consumedAt)))
    await tx.insert(emailVerificationTokens).values({ userId, tokenHash: hashSessionToken(token), expiresAt })
  })
  return token
}

export async function consumeEmailVerificationToken(token: string) {
  return getDb().transaction(async (tx) => {
    const rows = await tx
      .update(emailVerificationTokens)
      .set({ consumedAt: new Date() })
      .where(and(eq(emailVerificationTokens.tokenHash, hashSessionToken(token)), isNull(emailVerificationTokens.consumedAt), gt(emailVerificationTokens.expiresAt, new Date())))
      .returning()
    const verification = rows[0]
    if (!verification) return null

    await tx.update(emailVerificationTokens).set({ consumedAt: new Date() }).where(and(eq(emailVerificationTokens.userId, verification.userId), isNull(emailVerificationTokens.consumedAt)))
    const userRows = await tx.select().from(users).where(eq(users.id, verification.userId)).limit(1)
    const existingUser = userRows[0]
    if (!existingUser) return null
    const verifiedAdmin = getAdminEmails().includes(normalizeEmail(existingUser.email))
    const updatedUsers = await tx
      .update(users)
      .set({ emailVerifiedAt: new Date(), role: verifiedAdmin ? 'admin' : 'customer', updatedAt: new Date() })
      .where(eq(users.id, verification.userId))
      .returning()
    return updatedUsers[0] ?? null
  })
}
