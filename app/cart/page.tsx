import type { Metadata } from 'next'
import { CartClient } from '@/features/store/components/cart-client'
import { getCurrentUser } from '@/lib/server/services/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Cart',
  description: 'Review your cart and continue to secure Stripe checkout.',
  robots: { index: false, follow: false }
}

export default async function CartPage() {
  const account = await getCurrentUser()
  return (
    <main id="main-content" className="bg-shell py-10 lg:py-16">
      <div className="mx-auto max-w-[92rem] px-4 sm:px-6 lg:px-10">
        <CartClient account={account} />
      </div>
    </main>
  )
}
