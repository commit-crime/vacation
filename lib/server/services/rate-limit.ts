import 'server-only'

import { createHash } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { rateLimitWindows } from '@/lib/server/db/schema'

function hashIdentity(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

function firstForwardedValue(value: string | null) {
  return value?.split(',')[0]?.trim() || null
}

function lastForwardedValue(value: string | null) {
  const entries = value?.split(',').map((entry) => entry.trim()).filter(Boolean)
  return entries?.at(-1) ?? null
}

function expandIpv6(ip: string) {
  const ipv4Tail = ip.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/)
  if (ipv4Tail?.[1] && ipv4Tail[2]) {
    const octets = ipv4Tail[2].split('.').map((part) => Number.parseInt(part, 10))
    if (octets.some((part) => part > 255)) return null
    const high = ((octets[0] ?? 0) << 8 | (octets[1] ?? 0)).toString(16)
    const low = ((octets[2] ?? 0) << 8 | (octets[3] ?? 0)).toString(16)
    ip = `${ipv4Tail[1]}${high}:${low}`
  }

  const sides = ip.split('::')
  if (sides.length > 2) return null
  const head = sides[0] ? sides[0].split(':') : []
  const tail = sides.length === 2 && sides[1] ? sides[1].split(':') : []
  if (sides.length === 1 && head.length !== 8) return null
  if (sides.length === 2 && head.length + tail.length >= 8) return null
  const missing = 8 - head.length - tail.length
  const groups = sides.length === 2 ? [...head, ...Array.from({ length: missing }, () => '0'), ...tail] : head
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null
  return groups
}

function normalizeClientIp(value: string) {
  const ip = value.trim().toLowerCase().slice(0, 128)
  if (!ip.includes(':')) return ip
  const ipv4Mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/)
  if (ipv4Mapped?.[1]) return ipv4Mapped[1]
  const groups = expandIpv6(ip)
  if (!groups) return ip
  if (groups.slice(0, 5).every((group) => group === '0') && groups[5] === 'ffff') {
    const high = Number.parseInt(groups[6] ?? '0', 16)
    const low = Number.parseInt(groups[7] ?? '0', 16)
    return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`
  }
  return `${groups.slice(0, 4).join(':')}::/64`
}

export function getClientIp(request: Request) {
  if (process.env.VERCEL) {
    const value = firstForwardedValue(request.headers.get('x-vercel-forwarded-for'))
      ?? firstForwardedValue(request.headers.get('x-real-ip'))
      ?? firstForwardedValue(request.headers.get('x-forwarded-for'))
    return value ? normalizeClientIp(value) : 'unknown'
  }

  if (process.env.TRUST_PROXY_HEADERS === 'true') {
    const value = firstForwardedValue(request.headers.get('x-real-ip'))
      ?? lastForwardedValue(request.headers.get('x-forwarded-for'))
    return value ? normalizeClientIp(value) : 'unknown'
  }

  return 'unknown'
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
