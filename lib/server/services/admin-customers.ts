import 'server-only'

import { desc } from 'drizzle-orm'
import { getAdminEmails } from '@/lib/server/config/site'
import { getDb } from '@/lib/server/db/client'
import { users } from '@/lib/server/db/schema'
import { listOrdersForAdmin } from '@/lib/server/services/orders'
import type { AdminCustomerDTO, AdminOrderDTO } from '@/lib/shared/types/store'

function newestIso(values: Array<string | null>) {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1) ?? null
}

function oldestIso(values: Array<string | null>) {
  return values.filter((value): value is string => Boolean(value)).sort()[0] ?? null
}

function orderIsCollected(order: AdminOrderDTO) {
  return order.paymentStatus === 'paid' || order.paymentStatus === 'refunded'
}

export async function listCustomersForAdmin(): Promise<AdminCustomerDTO[]> {
  const [userRows, orderRows] = await Promise.all([
    getDb()
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        phone: users.phone,
        emailVerifiedAt: users.emailVerifiedAt,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(500),
    listOrdersForAdmin()
  ])

  const customers = new Map<string, AdminCustomerDTO>()

  for (const user of userRows) {
    const email = user.email.toLowerCase()
    customers.set(email, {
      key: email,
      name: user.name,
      email,
      phone: user.phone,
      accountUserId: user.id,
      accountRole: user.emailVerifiedAt && getAdminEmails().includes(email) ? 'admin' : 'customer',
      emailVerified: Boolean(user.emailVerifiedAt),
      registeredAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      orderCount: 0,
      paidOrderCount: 0,
      collectedCents: 0,
      currency: 'usd',
      firstOrderAt: null,
      lastOrderAt: null,
      orders: []
    })
  }

  for (const order of orderRows) {
    const email = order.customerEmail.toLowerCase()
    const existing = customers.get(email) ?? {
      key: email,
      name: order.customerName,
      email,
      phone: order.customerPhone,
      accountUserId: null,
      accountRole: null,
      emailVerified: false,
      registeredAt: null,
      lastLoginAt: null,
      orderCount: 0,
      paidOrderCount: 0,
      collectedCents: 0,
      currency: order.currency,
      firstOrderAt: null,
      lastOrderAt: null,
      orders: []
    }

    existing.orders.push(order)
    existing.orderCount += 1
    existing.currency = order.currency
    existing.firstOrderAt = oldestIso([existing.firstOrderAt, order.createdAt])
    existing.lastOrderAt = newestIso([existing.lastOrderAt, order.createdAt])
    if (!existing.phone && order.customerPhone) existing.phone = order.customerPhone
    if (!existing.accountUserId && order.customerName) existing.name = order.customerName

    if (orderIsCollected(order)) {
      existing.paidOrderCount += 1
      existing.collectedCents += Math.max(order.totalCents - order.amountRefundedCents, 0)
    }

    customers.set(email, existing)
  }

  return Array.from(customers.values()).sort((a, b) => {
    const aActivity = a.lastOrderAt ?? a.lastLoginAt ?? a.registeredAt ?? ''
    const bActivity = b.lastOrderAt ?? b.lastLoginAt ?? b.registeredAt ?? ''
    return bActivity.localeCompare(aActivity) || a.email.localeCompare(b.email)
  })
}
