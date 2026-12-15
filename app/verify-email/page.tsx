import type { Metadata } from 'next'
import { VerifyEmailClient } from '@/features/auth/components/verify-email-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Verify email',
  robots: { index: false, follow: false }
}

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-14 sm:px-6 lg:py-20">
      <VerifyEmailClient token={firstValue(params.token)} />
    </main>
  )
}
