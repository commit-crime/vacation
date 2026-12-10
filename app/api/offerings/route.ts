import { NextResponse } from 'next/server'
import { publicOfferings } from '@/lib/server/config/offerings'

export const runtime = 'nodejs'

export async function GET() {
  const response = NextResponse.json({ offerings: publicOfferings() })
  response.headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  return response
}
