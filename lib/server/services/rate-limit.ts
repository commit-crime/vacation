import 'server-only'

import { createHash } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { rateLimitWindows } from '@/lib/server/db/schema'

function hashIdentity(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

export function getClientIp(request: Request) {
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
  if (vercelForwarded) return vercelForwarded
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}

export async function consumeRateLimit(input: {
  name: string
  identity: string
  limit: number
  windowSeconds: number
}) {
  const nowSeconds = Math.floor(Date.now() / 1000)
  const window = Math.floor(nowSeconds / input.windowSeconds)
  const key = `${input.name}:${hashIdentity(input.identity)}:${window}`
  const expiresAt = new Date((window + 1) * input.windowSeconds * 1000 + input.windowSeconds * 1000)

  const rows = await getDb()
    .insert(rateLimitWindows)
    .values({ key, count: 1, expiresAt })
    .onConflictDoUpdate({
      target: rateLimitWindows.key,
      set: { count: sql`${rateLimitWindows.count} + 1`, updatedAt: new Date() }
    })
    .returning({ count: rateLimitWindows.count })

  const count = rows[0]?.count ?? input.limit + 1
  return { allowed: count <= input.limit, count, limit: input.limit }
}
