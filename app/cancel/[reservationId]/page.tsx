import type { Metadata } from 'next'
import { CancellationClient } from '@/features/cancellation/components/cancellation-client'

export const metadata: Metadata = {
  title: 'Cancel a booking',
  robots: { index: false, follow: false }
}

export default async function CancellationPage({ params }: { params: Promise<{ reservationId: string }> }) {
  const { reservationId } = await params
  return (
    <main id="main-content" className="bg-shell px-4 py-16 sm:px-6 lg:px-8">
      <CancellationClient reservationId={reservationId} />
    </main>
  )
}
