import { NextResponse, type NextRequest } from 'next/server'
import { deleteAuthSession, SESSION_COOKIE_NAME } from '@/lib/server/services/auth'
import { clearSessionCookie } from '@/lib/server/services/auth-cookies'
import { jsonError, noStore } from '@/lib/server/services/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    await deleteAuthSession(request.cookies.get(SESSION_COOKIE_NAME)?.value)
    const response = noStore(NextResponse.json({ ok: true }))
    clearSessionCookie(response)
    return response
  } catch (error) {
    return jsonError(error)
  }
}
