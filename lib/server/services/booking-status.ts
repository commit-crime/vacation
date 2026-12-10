import 'server-only'

import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { reservations } from '@/lib/server/db/schema'
import { ServiceError } from '@/lib/server/services/http'
import type { BookingStatusResponse } from '@/lib/shared/types/booking'

export async function getBookingStatusBySessionId(sessionId: string): Promise<BookingStatusResponse> {
  const rows = await getDb().select().from(reservations).where(eq(reservations.stripeCheckoutSessionId, sessionId)).limit(1)
  const reservation = rows[0]
  if (!reservation) throw new ServiceError(404, 'booking_not_found', 'We could not find a booking for this checkout session.')
  return {
    status: reservation.status,
    offeringTitle: reservation.offeringTitle,
    startDate: reservation.startDate,
    endDate: reservation.endDate,
    guestCount: reservation.guestCount,
    amountTotalCents: reservation.amountTotalCents,
    currency: reservation.currency
  }
}
