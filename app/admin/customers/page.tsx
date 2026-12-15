import type { Metadata } from 'next'
import { BadgeCheck, ChevronDown, Search, ShoppingBag, UsersRound } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { OrderCard } from '@/features/store/components/order-summary'
import { requireAdminPage } from '@/lib/server/services/auth'
import { listCustomersForAdmin } from '@/lib/server/services/admin-customers'
import { cn } from '@/lib/shared/utils/cn'
import { displayDateTime } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Manage customers',
  robots: { index: false, follow: false }
}

type AdminCustomersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? ''
}

export default async function AdminCustomersPage({ searchParams }: AdminCustomersPageProps) {
  await requireAdminPage()
  const params = await searchParams
  const query = firstParam(params.q).trim()
  const normalizedQuery = query.toLowerCase()
  const customers = await listCustomersForAdmin()
  const filteredCustomers = normalizedQuery
    ? customers.filter((customer) => [customer.name, customer.email, customer.phone ?? ''].some((value) => value.toLowerCase().includes(normalizedQuery)))
    : customers
  const registeredCount = customers.filter((customer) => customer.accountUserId).length
  const orderingCustomerCount = customers.filter((customer) => customer.orderCount > 0).length

  return (
    <main id="main-content" className="bg-shell py-12 lg:py-18">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-6 border-b border-ink/16 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-label text-coral">Customer administration</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.88] tracking-[-0.045em] text-ink sm:text-7xl">Customers</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/66">Registered accounts and guest checkout emails are grouped together, with each customer’s orders available directly below their summary.</p>
          </div>
          <form action="/admin/customers" className="flex w-full max-w-md gap-2">
            <label className="relative flex-1">
              <span className="sr-only">Search customers</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/45" aria-hidden />
              <input type="search" name="q" defaultValue={query} placeholder="Search name or email" className="h-12 w-full rounded-full border border-ink/12 bg-porcelain/80 pl-11 pr-4 text-sm font-semibold text-ink outline-none transition focus:border-coral/45 focus:ring-4 focus:ring-coral/12" />
            </label>
            <button type="submit" className={cn(buttonVariants({ variant: 'outline' }), 'h-12')}>Search</button>
          </form>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <div className="premium-card p-5">
            <UsersRound className="h-7 w-7 text-coral" aria-hidden />
            <p className="mt-3 font-display text-5xl leading-none tracking-[-0.045em] text-ink">{customers.length}</p>
            <p className="mt-2 editorial-label text-moss">Known customers</p>
          </div>
          <div className="premium-card p-5">
            <BadgeCheck className="h-7 w-7 text-pine" aria-hidden />
            <p className="mt-3 font-display text-5xl leading-none tracking-[-0.045em] text-ink">{registeredCount}</p>
            <p className="mt-2 editorial-label text-moss">Registered accounts</p>
          </div>
          <div className="premium-card p-5">
            <ShoppingBag className="h-7 w-7 text-coral" aria-hidden />
            <p className="mt-3 font-display text-5xl leading-none tracking-[-0.045em] text-ink">{orderingCustomerCount}</p>
            <p className="mt-2 editorial-label text-moss">Customers with orders</p>
          </div>
        </div>

        {normalizedQuery ? <p className="mt-6 text-sm font-semibold text-ink/64">Showing {filteredCustomers.length} of {customers.length} customers for “{query}”.</p> : null}

        <div className="mt-8 space-y-4">
          {filteredCustomers.length ? filteredCustomers.map((customer) => (
            <details key={customer.key} className="premium-card group overflow-hidden p-0">
              <summary className="grid cursor-pointer list-none gap-4 p-5 transition hover:bg-porcelain/70 marker:hidden lg:grid-cols-[minmax(0,1.4fr)_7rem_8rem_9rem_2rem] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-4xl leading-none tracking-[-0.035em] text-ink">{customer.name}</h2>
                    <span className="soft-chip">{customer.accountUserId ? 'Account' : 'Guest'}</span>
                    {customer.accountUserId ? <span className="soft-chip">{customer.emailVerified ? 'Verified' : 'Unverified'}</span> : null}
                    {customer.accountRole === 'admin' ? <span className="soft-chip border-coral/30 bg-coral/10 text-coral">Admin</span> : null}
                  </div>
                  <p className="mt-2 break-all text-sm font-semibold text-ink/62">{customer.email}</p>
                </div>
                <div>
                  <p className="editorial-label text-moss">Orders</p>
                  <p className="mt-1 font-display text-3xl leading-none text-ink">{customer.orderCount}</p>
                </div>
                <div>
                  <p className="editorial-label text-moss">Collected</p>
                  <p className="mt-1 font-display text-3xl leading-none text-ink">{formatMoney(customer.collectedCents, customer.currency)}</p>
                </div>
                <div>
                  <p className="editorial-label text-moss">Last order</p>
                  <p className="mt-1 text-sm font-bold text-ink">{customer.lastOrderAt ? displayDateTime(customer.lastOrderAt) : 'No orders'}</p>
                </div>
                <ChevronDown className="h-5 w-5 justify-self-end text-ink/45 transition duration-300 group-open:rotate-180" aria-hidden />
              </summary>

              <div className="border-t border-ink/10 bg-shell/58 p-5">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="hairline-box rounded-2xl p-4">
                    <p className="editorial-label text-coral">Contact</p>
                    <p className="mt-2 break-all text-sm font-bold text-ink">{customer.email}</p>
                    <p className="mt-1 text-sm text-ink/62">{customer.phone ?? 'No phone on file'}</p>
                  </div>
                  <div className="hairline-box rounded-2xl p-4">
                    <p className="editorial-label text-coral">Account</p>
                    <p className="mt-2 text-sm font-bold capitalize text-ink">{customer.accountUserId ? customer.accountRole ?? 'customer' : 'Guest only'}</p>
                    <p className="mt-1 text-sm text-ink/62">{customer.registeredAt ? `Joined ${displayDateTime(customer.registeredAt)}` : 'No registered account'}</p>
                  </div>
                  <div className="hairline-box rounded-2xl p-4">
                    <p className="editorial-label text-coral">Payment activity</p>
                    <p className="mt-2 text-sm font-bold text-ink">{customer.paidOrderCount} paid or refunded orders</p>
                    <p className="mt-1 text-sm text-ink/62">Net collected {formatMoney(customer.collectedCents, customer.currency)}</p>
                  </div>
                  <div className="hairline-box rounded-2xl p-4">
                    <p className="editorial-label text-coral">Order window</p>
                    <p className="mt-2 text-sm font-bold text-ink">{customer.firstOrderAt ? displayDateTime(customer.firstOrderAt) : 'No first order'}</p>
                    <p className="mt-1 text-sm text-ink/62">{customer.lastOrderAt ? `Latest ${displayDateTime(customer.lastOrderAt)}` : 'No latest order'}</p>
                  </div>
                </div>

                <div className="mt-6">
                  <h3 className="font-display text-3xl leading-none tracking-[-0.03em] text-ink">Customer orders</h3>
                  {customer.orders.length ? (
                    <div className="mt-4 space-y-3">
                      {customer.orders.map((order) => <OrderCard key={order.id} order={order} hrefPrefix="/admin/orders" />)}
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-ink/18 bg-porcelain/55 p-6 text-sm font-semibold text-ink/62">This customer has no orders yet.</div>
                  )}
                </div>
              </div>
            </details>
          )) : (
            <div className="premium-card p-10 text-center">
              <p className="font-display text-4xl leading-none text-ink">No customers found.</p>
              <p className="mt-3 text-sm text-ink/65">{normalizedQuery ? 'Try a different name or email search.' : 'Customers will appear here after signup or checkout.'}</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
