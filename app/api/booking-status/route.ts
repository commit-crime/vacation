import { retiredTravelEndpoint } from '@/lib/server/services/retired'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return retiredTravelEndpoint()
}
