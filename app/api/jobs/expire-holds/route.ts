import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { expireDueStoreCheckouts } from '@/lib/server/services/expire-store-checkouts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function bearerMatches(header: string | null, secret: string) {
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : ''
  const expected = createHash('sha256').update(secret).digest()
  const actual = createHash('sha256').update(token).digest()
  return timingSafeEqual(actual, expected)
}

async function runAuthenticatedCleanup(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: 'Cron secret is not configured.' }, { status: 500 })
  if (!bearerMatches(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }
  const result = await expireDueStoreCheckouts()
  return NextResponse.json(result)
}

export async function POST(request: Request) {
  return runAuthenticatedCleanup(request)
}

export async function GET(request: Request) {
  return runAuthenticatedCleanup(request)
}
