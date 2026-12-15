import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/features/auth/components/auth-form'
import { getCurrentUser } from '@/lib/server/services/auth'
import { sanitizeNextPath } from '@/lib/shared/utils/navigation'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create an optional Golden Hour Goods account to track orders.',
  robots: { index: false, follow: false }
}

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const nextPath = sanitizeNextPath(firstValue(params.next), '/account')
  const user = await getCurrentUser()
  if (user) redirect(nextPath)
  return (
    <main id="main-content" className="texture-grain bg-shell px-4 py-14 sm:px-6 lg:py-20">
      <AuthForm mode="signup" nextPath={nextPath} />
    </main>
  )
}
