import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/server/services/auth'
import { jsonError, noStore } from '@/lib/server/services/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const user = await getCurrentUser()
    return noStore(NextResponse.json({ user }))
  } catch (error) {
    return jsonError(error)
  }
}
