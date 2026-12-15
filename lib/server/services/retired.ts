import 'server-only'

import { NextResponse } from 'next/server'

export function retiredTravelEndpoint() {
  return NextResponse.json(
    {
      error: {
        code: 'travel_storefront_retired',
        message: 'The travel booking storefront has been replaced by the online store. This endpoint is no longer available.',
        details: {}
      }
    },
    { status: 410 }
  )
}
