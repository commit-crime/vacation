import Link from 'next/link'
import type { Metadata } from 'next'
import { MailCheck, PackageSearch, ShieldCheck, UserRound } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { LogoutButton } from '@/features/auth/components/logout-button'
import { ResendVerificationButton } from '@/features/auth/components/resend-verification-button'
import { requireAccountPage } from '@/lib/server/services/auth'
import { cn } from '@/lib/shared/utils/cn'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Account',
  robots: { index: false, follow: false }
}

export default async function AccountPage() {
  const user = await requireAccountPage()

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-5 border-b border-ink/16 pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="editorial-label text-coral">Your account</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] sm:text-7xl text-ink">Hello, {user.name.split(' ')[0]}.</h1>
          </div>
          <LogoutButton />
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          <section className="premium-card p-6" aria-labelledby="profile-heading">
            <UserRound className="h-8 w-8 text-coral" aria-hidden />
            <h2 id="profile-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Profile</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div><dt className="editorial-label text-moss">Name</dt><dd className="mt-1 font-bold text-ink">{user.name}</dd></div>
              <div><dt className="editorial-label text-moss">Email</dt><dd className="mt-1 break-all font-bold text-ink">{user.email}</dd></div>
              <div><dt className="editorial-label text-moss">Role</dt><dd className="mt-1 font-bold capitalize text-ink">{user.role}</dd></div>
            </dl>
          </section>

          <section className="premium-card p-6" aria-labelledby="verification-heading">
            <MailCheck className={user.emailVerified ? 'h-8 w-8 text-pine' : 'h-8 w-8 text-coral'} aria-hidden />
            <h2 id="verification-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Email verification</h2>
            {user.emailVerified ? (
              <p className="mt-4 text-sm leading-6 text-ink/66">Your email is verified. Orders placed as a guest with this email can appear in your order history.</p>
            ) : (
              <>
                <p className="mt-4 text-sm leading-6 text-ink/66">Verify your email before guest orders using this address are shown in your account. New signed-in orders are attached immediately either way.</p>
                <div className="mt-5"><ResendVerificationButton /></div>
              </>
            )}
          </section>

          <section className="premium-card-dark p-6 text-shell" aria-labelledby="orders-heading">
            <PackageSearch className="h-8 w-8 text-sun" aria-hidden />
            <h2 id="orders-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em]">Orders</h2>
            <p className="mt-4 text-sm leading-6 text-shell/68">Review payment and fulfillment status, items, totals, and shipping details for orders visible to this account.</p>
            <Link href="/account/orders" className={cn(buttonVariants({ variant: 'inverse' }), 'mt-6')}>View order history</Link>
          </section>
        </div>

        {user.role === 'admin' ? (
          <section className="mt-5 rounded-[1.5rem] border border-coral/25 bg-coral/8 p-6 shadow-[0_16px_45px_rgb(16_36_47/0.06)]" aria-labelledby="admin-heading">
            <ShieldCheck className="h-8 w-8 text-coral" aria-hidden />
            <h2 id="admin-heading" className="mt-4 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Store administration</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/66">Your email is configured as an administrator. Manage the catalog and fulfillment workflow from the admin area.</p>
            <Link href="/admin" className={cn(buttonVariants(), 'mt-5')}>Open admin</Link>
          </section>
        ) : null}
      </div>
    </main>
  )
}
