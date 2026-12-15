import type { Metadata } from 'next'
import { OrderStatusClient } from '@/features/store/components/order-status-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Order confirmation',
  robots: { index: false, follow: false }
}

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const sessionId = firstValue(params.session_id)
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-14 sm:px-6 lg:py-20">
      <OrderStatusClient sessionId={sessionId} />
    </main>
  )
}
