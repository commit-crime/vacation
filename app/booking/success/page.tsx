import type { Metadata } from 'next'
import { BookingStatusClient } from '@/features/booking/components/booking-status-client'

export const metadata: Metadata = {
  title: 'Booking confirmation status',
  robots: { index: false, follow: false }
}

export default async function BookingSuccessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const sessionValue = params.session_id
  const sessionId = Array.isArray(sessionValue) ? sessionValue[0] : sessionValue
  return (
    <main id="main-content" className="bg-shell px-4 py-16 sm:px-6 lg:px-8">
      <BookingStatusClient sessionId={sessionId} />
    </main>
  )
}
