import 'server-only'

import { and, eq, gt, isNotNull, isNull, or } from 'drizzle-orm'
import { Resend } from 'resend'
import { DateTime } from 'luxon'
import { getAppUrl, getStaffNotificationEmails, siteConfig } from '@/lib/server/config/site'
import { getDb } from '@/lib/server/db/client'
import { orderItems, orders, reservations, type Order, type OrderItem, type Reservation } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { decryptCancellationToken } from '@/lib/server/services/tokens'
import type { InquiryRequestInput } from '@/lib/shared/schemas/inquiry'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

type EmailMessage = {
  to: string | string[]
  subject: string
  html: string
  text: string
  developmentPreview?: string
}

type GlobalWithResend = typeof globalThis & { __vacationResend?: Resend }
const globalForResend = globalThis as GlobalWithResend

function getResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) return null
  if (!globalForResend.__vacationResend) globalForResend.__vacationResend = new Resend(key)
  return globalForResend.__vacationResend
}

function escapeHtml(value: unknown) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function emailFrom() {
  const configured = process.env.EMAIL_FROM
  if (!configured && process.env.NODE_ENV === 'production') throw new Error('EMAIL_FROM is not configured')
  return configured ?? `${siteConfig.name} <orders@example.com>`
}

async function sendEmail(message: EmailMessage) {
  const resend = getResend()
  if (!resend) {
    if (process.env.NODE_ENV === 'production') throw new Error('RESEND_API_KEY is not configured')
    console.warn('email_delivery_simulated', { subject: message.subject, toCount: Array.isArray(message.to) ? message.to.length : 1, developmentPreview: message.developmentPreview })
    return { id: 'development-simulated' }
  }

  const { data, error } = await resend.emails.send({
    from: emailFrom(),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text
  })
  if (error) throw new Error(error.message)
  return data
}

function staffRecipients() {
  const recipients = getStaffNotificationEmails()
  if (recipients.length === 0) {
    if (process.env.NODE_ENV === 'production') throw new Error('STAFF_NOTIFICATION_EMAILS is not configured')
    return ['owner@example.com']
  }
  return recipients
}

function baseLayout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#fbf7ef;padding:24px;font-family:Arial,sans-serif;color:#17211d"><main style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e7dcc8;border-radius:18px;padding:28px"><p style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#62755f;margin:0 0 12px">${escapeHtml(siteConfig.name)}</p><h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.15;margin:0 0 20px">${escapeHtml(title)}</h1>${body}<hr style="border:0;border-top:1px solid #e7dcc8;margin:28px 0"/><p style="font-size:13px;color:#62755f">Questions? Contact ${escapeHtml(siteConfig.supportEmail)} or ${escapeHtml(siteConfig.supportPhone)}.</p></main></body></html>`
}

function bookingDetailsHtml(reservation: Reservation) {
  return `<dl style="display:grid;grid-template-columns:150px 1fr;gap:8px;font-size:15px"><dt style="font-weight:700">Trip</dt><dd>${escapeHtml(reservation.offeringTitle)}</dd>${reservation.destination ? `<dt style="font-weight:700">Destination</dt><dd>${escapeHtml(reservation.destination)}</dd>` : ''}<dt style="font-weight:700">Dates</dt><dd>${escapeHtml(displayDateRange(reservation.startDate, reservation.endDate))}</dd><dt style="font-weight:700">Guests</dt><dd>${reservation.guestCount}</dd><dt style="font-weight:700">Total paid</dt><dd>${escapeHtml(formatMoney(reservation.amountTotalCents, reservation.currency))}</dd><dt style="font-weight:700">Reservation</dt><dd>${escapeHtml(reservation.id)}</dd></dl>`
}

function cancellationPolicyText(reservation: Reservation) {
  const policy = reservation.cancellationPolicySnapshot as { mode?: string; cutoffDays?: number }
  if (policy.mode === 'full_before_cutoff') return `Full refund when cancelled at least ${policy.cutoffDays ?? 0} days before the trip start date.`
  return 'This booking is non-refundable after payment.'
}

function cancellationDeadlineText(reservation: Reservation) {
  const policy = reservation.cancellationPolicySnapshot as { mode?: string; cutoffDays?: number }
  if (policy.mode !== 'full_before_cutoff') return null
  const deadline = DateTime.fromISO(reservation.startDate, { zone: reservation.timezone })
    .startOf('day')
    .minus({ days: policy.cutoffDays ?? 0 })
  return deadline.toFormat('MMM d, yyyy h:mm a ZZZZ')
}

async function claimCustomerConfirmation(reservationId: string) {
  const rows = await getDb()
    .update(reservations)
    .set({ customerConfirmationSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reservations.id, reservationId), isNull(reservations.customerConfirmationSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearCustomerConfirmation(reservationId: string) {
  await getDb()
    .update(reservations)
    .set({ customerConfirmationSentAt: null, updatedAt: new Date() })
    .where(eq(reservations.id, reservationId))
}

async function claimStaffNotification(reservationId: string) {
  const rows = await getDb()
    .update(reservations)
    .set({ staffNotificationSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reservations.id, reservationId), isNull(reservations.staffNotificationSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearStaffNotification(reservationId: string) {
  await getDb().update(reservations).set({ staffNotificationSentAt: null, updatedAt: new Date() }).where(eq(reservations.id, reservationId))
}

async function claimCustomerCancellation(reservationId: string) {
  const rows = await getDb()
    .update(reservations)
    .set({ cancellationEmailSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reservations.id, reservationId), isNull(reservations.cancellationEmailSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearCustomerCancellation(reservationId: string) {
  await getDb().update(reservations).set({ cancellationEmailSentAt: null, updatedAt: new Date() }).where(eq(reservations.id, reservationId))
}

async function claimStaffCancellation(reservationId: string) {
  const rows = await getDb()
    .update(reservations)
    .set({ staffCancellationSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reservations.id, reservationId), isNull(reservations.staffCancellationSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearStaffCancellation(reservationId: string) {
  await getDb().update(reservations).set({ staffCancellationSentAt: null, updatedAt: new Date() }).where(eq(reservations.id, reservationId))
}

async function loadReservation(reservationId: string) {
  const rows = await getDb().select().from(reservations).where(eq(reservations.id, reservationId)).limit(1)
  if (!rows[0]) throw new Error(`Reservation not found: ${reservationId}`)
  return rows[0]
}

async function sendCustomerConfirmation(reservation: Reservation, cancellationToken: string) {
  const claimed = await claimCustomerConfirmation(reservation.id)
  if (!claimed) return false
  const cancellationUrl = `${getAppUrl()}/cancel/${reservation.id}#${cancellationToken}`
  const text = [
    `Your ${reservation.offeringTitle} booking is confirmed.`,
    reservation.destination ? `Destination: ${reservation.destination}` : null,
    `Dates: ${displayDateRange(reservation.startDate, reservation.endDate)}`,
    `Guests: ${reservation.guestCount}`,
    `Total paid: ${formatMoney(reservation.amountTotalCents, reservation.currency)}`,
    `Cancellation policy: ${cancellationPolicyText(reservation)}`,
    cancellationDeadlineText(reservation) ? `Cancellation deadline: ${cancellationDeadlineText(reservation)}` : null,
    `Manage cancellation: ${cancellationUrl}`
  ].filter(Boolean).join('\n')
  const html = baseLayout(
    'Your booking is confirmed',
    `<p>You're in. Your payment was verified and your reservation is confirmed.</p>${bookingDetailsHtml(reservation)}<p><strong>Cancellation policy:</strong> ${escapeHtml(cancellationPolicyText(reservation))}${cancellationDeadlineText(reservation) ? `<br/><strong>Cancellation deadline:</strong> ${escapeHtml(cancellationDeadlineText(reservation))}` : ''}</p><p><a href="${escapeHtml(cancellationUrl)}" style="display:inline-block;background:#d95f43;color:#ffffff;text-decoration:none;padding:13px 18px;border-radius:999px;font-weight:700">Review cancellation options</a></p><p style="font-size:13px;color:#62755f">Keep this email. The cancellation link is unique to your booking.</p>`
  )

  try {
    await sendEmail({ to: reservation.customerEmail, subject: `Confirmed: ${reservation.offeringTitle}`, html, text })
    return true
  } catch (error) {
    await clearCustomerConfirmation(reservation.id)
    throw error
  }
}

async function sendStaffBookingNotification(reservation: Reservation) {
  const claimed = await claimStaffNotification(reservation.id)
  if (!claimed) return false
  const text = [
    `New confirmed booking: ${reservation.offeringTitle}`,
    `Dates: ${displayDateRange(reservation.startDate, reservation.endDate)}`,
    `Guests: ${reservation.guestCount}`,
    `Customer: ${reservation.customerName} <${reservation.customerEmail}>`,
    `Total: ${formatMoney(reservation.amountTotalCents, reservation.currency)}`,
    `Reservation: ${reservation.id}`
  ].join('\n')
  const html = baseLayout(
    'New confirmed booking',
    `${bookingDetailsHtml(reservation)}<p><strong>Customer:</strong> ${escapeHtml(reservation.customerName)} &lt;${escapeHtml(reservation.customerEmail)}&gt;${reservation.customerPhone ? `<br/>Phone: ${escapeHtml(reservation.customerPhone)}` : ''}</p><p>Stripe metadata includes the reservation ID, offering, dates, and guest count.</p>`
  )

  try {
    await sendEmail({ to: staffRecipients(), subject: `New booking: ${reservation.offeringTitle}`, html, text })
    return true
  } catch (error) {
    await clearStaffNotification(reservation.id)
    throw error
  }
}

export async function sendBookingConfirmationEmails(reservationId: string, rawCancellationToken?: string) {
  const reservation = await loadReservation(reservationId)
  const token = rawCancellationToken ?? (reservation.cancellationTokenCiphertext ? decryptCancellationToken(reservation.cancellationTokenCiphertext) : null)
  if (!token) throw new Error('Cannot send confirmation email without a cancellation token')

  const results = await Promise.allSettled([
    sendCustomerConfirmation(reservation, token),
    sendStaffBookingNotification(reservation)
  ])

  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      await recordAuditEvent(getDb(), {
        reservationId,
        eventType: 'email_delivery_failed',
        metadata: { email: index === 0 ? 'customer_confirmation' : 'staff_booking_notification' }
      })
    }
  }

  if (results[0]?.status === 'rejected') {
    await sendStaffAlert('Customer confirmation email failed', `Reservation ${reservation.id} was confirmed, but the customer confirmation email failed. Use the encrypted cancellation token recovery path and contact the customer.`)
  }
}

function cancellationOutcomeText(reservation: Reservation) {
  if (reservation.status === 'cancelled_refunded') return `A refund of ${formatMoney(reservation.amountRefundedCents, reservation.currency)} has been completed or accepted by Stripe.`
  if (reservation.status === 'cancelled_refund_pending') return 'Your cancellation was accepted and the refund is processing.'
  if (reservation.status === 'cancelled_refund_failed') return 'Your cancellation was accepted, but the refund requires staff review.'
  return 'Your cancellation was accepted. No refund is due under the cancellation policy.'
}

async function sendCustomerCancellationEmail(reservation: Reservation) {
  const claimed = await claimCustomerCancellation(reservation.id)
  if (!claimed) return false
  const outcome = cancellationOutcomeText(reservation)
  const text = [`Cancellation update for ${reservation.offeringTitle}`, outcome, `Reservation: ${reservation.id}`].join('\n')
  const html = baseLayout('Your cancellation was received', `<p>${escapeHtml(outcome)}</p>${bookingDetailsHtml(reservation)}`)
  try {
    await sendEmail({ to: reservation.customerEmail, subject: `Cancellation update: ${reservation.offeringTitle}`, html, text })
    return true
  } catch (error) {
    await clearCustomerCancellation(reservation.id)
    throw error
  }
}

async function sendStaffCancellationEmail(reservation: Reservation) {
  const claimed = await claimStaffCancellation(reservation.id)
  if (!claimed) return false
  const outcome = cancellationOutcomeText(reservation)
  const text = [`Cancellation for ${reservation.offeringTitle}`, outcome, `Reservation: ${reservation.id}`, `Customer: ${reservation.customerName} <${reservation.customerEmail}>`].join('\n')
  const html = baseLayout('Booking cancelled', `<p>${escapeHtml(outcome)}</p>${bookingDetailsHtml(reservation)}<p><strong>Customer:</strong> ${escapeHtml(reservation.customerName)} &lt;${escapeHtml(reservation.customerEmail)}&gt;</p>`)
  try {
    await sendEmail({ to: staffRecipients(), subject: `Cancellation: ${reservation.offeringTitle}`, html, text })
    return true
  } catch (error) {
    await clearStaffCancellation(reservation.id)
    throw error
  }
}

export async function sendCancellationEmails(reservationId: string) {
  const reservation = await loadReservation(reservationId)
  const results = await Promise.allSettled([sendCustomerCancellationEmail(reservation), sendStaffCancellationEmail(reservation)])
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      await recordAuditEvent(getDb(), {
        reservationId,
        eventType: 'email_delivery_failed',
        metadata: { email: index === 0 ? 'customer_cancellation' : 'staff_cancellation' }
      })
    }
  }
}

export async function sendStaffAlert(subject: string, body: string) {
  const html = baseLayout(subject, `<p>${escapeHtml(body)}</p>`)
  await sendEmail({ to: staffRecipients(), subject: `[${siteConfig.name} alert] ${subject}`, html, text: body })
}

export async function sendRefundFailureAlert(reservationId: string, reason: string) {
  await sendStaffAlert('Refund failure needs attention', `Reservation ${reservationId}: ${reason}`)
}

export async function sendPaymentExceptionAlert(reservationId: string, reason: string) {
  await sendStaffAlert('Payment fulfillment exception', `Reservation ${reservationId}: ${reason}`)
}

export async function sendInquiryEmail(input: InquiryRequestInput) {
  const lines = [
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Phone: ${input.phone || 'Not provided'}`,
    `Destinations: ${input.destinationInterests}`,
    `Approximate dates: ${input.approximateDates}`,
    `Group size: ${input.groupSize}`,
    `Budget: ${input.budgetRange}`,
    `Notes: ${input.notes || 'None'}`
  ]
  const html = baseLayout(
    'New custom-trip inquiry',
    `<dl style="display:grid;grid-template-columns:160px 1fr;gap:8px">${lines
      .map((line) => {
        const [label, ...rest] = line.split(': ')
        return `<dt style="font-weight:700">${escapeHtml(label)}</dt><dd>${escapeHtml(rest.join(': '))}</dd>`
      })
      .join('')}</dl>`
  )
  await sendEmail({ to: staffRecipients(), subject: `Custom-trip inquiry from ${input.name}`, html, text: lines.join('\n') })
}

function orderItemsText(items: OrderItem[], currency: string) {
  return items.map((item) => `${item.quantity} × ${item.productName} — ${formatMoney(item.lineTotalCents, currency)}`).join('\n')
}

function orderItemsHtml(items: OrderItem[], currency: string) {
  return `<ul style="padding-left:20px">${items
    .map((item) => `<li>${item.quantity} × ${escapeHtml(item.productName)} — ${escapeHtml(formatMoney(item.lineTotalCents, currency))}</li>`)
    .join('')}</ul>`
}

function orderShippingHtml(order: Order) {
  const address = order.shippingAddress as { name?: string; line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; country?: string } | null
  if (!address) return '<p><strong>Shipping address:</strong> Stripe is still finishing address collection.</p>'
  const lines = [address.name, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean)
  return `<p><strong>Ship to:</strong><br/>${lines.map((line) => escapeHtml(line)).join('<br/>')}</p>`
}

async function loadOrder(orderId: string) {
  const rows = await getDb().select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!rows[0]) throw new Error(`Order not found: ${orderId}`)
  const items = await getDb().select().from(orderItems).where(eq(orderItems.orderId, orderId))
  return { order: rows[0], items }
}

async function claimOrderCustomerConfirmation(orderId: string) {
  const rows = await getDb()
    .update(orders)
    .set({ customerConfirmationSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.customerConfirmationSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearOrderCustomerConfirmation(orderId: string) {
  await getDb().update(orders).set({ customerConfirmationSentAt: null, updatedAt: new Date() }).where(eq(orders.id, orderId))
}

async function claimOrderStaffNotification(orderId: string) {
  const rows = await getDb()
    .update(orders)
    .set({ staffNotificationSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.staffNotificationSentAt)))
    .returning()
  return rows[0] ?? null
}

async function clearOrderStaffNotification(orderId: string) {
  await getDb().update(orders).set({ staffNotificationSentAt: null, updatedAt: new Date() }).where(eq(orders.id, orderId))
}

async function sendCustomerOrderConfirmation(order: Order, items: OrderItem[]) {
  const claimed = await claimOrderCustomerConfirmation(order.id)
  if (!claimed) return false
  const text = [
    `Order ${order.orderNumber} is confirmed.`,
    '',
    orderItemsText(items, order.currency),
    '',
    `Subtotal: ${formatMoney(order.subtotalCents, order.currency)}`,
    `Shipping: ${formatMoney(order.shippingCents, order.currency)}`,
    `Total paid: ${formatMoney(order.totalCents, order.currency)}`,
    `View orders: ${getAppUrl()}/account/orders`
  ].join('\n')
  const html = baseLayout(
    'Your order is confirmed',
    `<p>Thanks for your order. Payment was verified and the order is now in the fulfillment queue.</p><p><strong>Order:</strong> ${escapeHtml(order.orderNumber)}</p>${orderItemsHtml(items, order.currency)}<p><strong>Subtotal:</strong> ${escapeHtml(formatMoney(order.subtotalCents, order.currency))}<br/><strong>Shipping:</strong> ${escapeHtml(formatMoney(order.shippingCents, order.currency))}<br/><strong>Total paid:</strong> ${escapeHtml(formatMoney(order.totalCents, order.currency))}</p>${orderShippingHtml(order)}<p><a href="${escapeHtml(`${getAppUrl()}/account/orders`)}" style="display:inline-block;background:#c65335;color:#ffffff;text-decoration:none;padding:13px 18px;border-radius:999px;font-weight:700">View order history</a></p>`
  )
  try {
    await sendEmail({ to: order.customerEmail, subject: `Order confirmed: ${order.orderNumber}`, html, text })
    return true
  } catch (error) {
    await clearOrderCustomerConfirmation(order.id)
    throw error
  }
}

async function sendStaffOrderNotification(order: Order, items: OrderItem[]) {
  const claimed = await claimOrderStaffNotification(order.id)
  if (!claimed) return false
  const text = [
    `New paid order: ${order.orderNumber}`,
    `Customer: ${order.customerName} <${order.customerEmail}>`,
    order.customerPhone ? `Phone: ${order.customerPhone}` : null,
    '',
    orderItemsText(items, order.currency),
    '',
    `Total: ${formatMoney(order.totalCents, order.currency)}`,
    `Admin: ${getAppUrl()}/admin/orders/${order.id}`
  ].filter(Boolean).join('\n')
  const adminUrl = `${getAppUrl()}/admin/orders/${order.id}`
  const html = baseLayout(
    'New paid order',
    `<p><strong>Order:</strong> ${escapeHtml(order.orderNumber)}</p><p><strong>Customer:</strong> ${escapeHtml(order.customerName)} &lt;${escapeHtml(order.customerEmail)}&gt;${order.customerPhone ? `<br/>Phone: ${escapeHtml(order.customerPhone)}` : ''}</p>${orderItemsHtml(items, order.currency)}<p><strong>Total:</strong> ${escapeHtml(formatMoney(order.totalCents, order.currency))}</p>${orderShippingHtml(order)}<p><a href="${escapeHtml(adminUrl)}">Open order in admin</a></p>`
  )
  try {
    await sendEmail({ to: staffRecipients(), subject: `New order: ${order.orderNumber}`, html, text })
    return true
  } catch (error) {
    await clearOrderStaffNotification(order.id)
    throw error
  }
}

export async function sendOrderConfirmationEmails(orderId: string) {
  const { order, items } = await loadOrder(orderId)
  const results = await Promise.allSettled([sendCustomerOrderConfirmation(order, items), sendStaffOrderNotification(order, items)])
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      await recordAuditEvent(getDb(), {
        orderId,
        eventType: 'email_delivery_failed',
        metadata: { email: index === 0 ? 'customer_order_confirmation' : 'staff_order_notification' }
      })
    }
  }
  if (results[0]?.status === 'rejected') {
    await sendStaffAlert('Customer order confirmation email failed', `Order ${order.orderNumber} was paid, but the customer confirmation email failed.`)
  }
}

export async function retryPendingOrderConfirmationEmails(now = new Date(), limit = 10) {
  const retryWindowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const rows = await getDb()
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.paymentStatus, 'paid'),
        isNotNull(orders.paidAt),
        gt(orders.paidAt, retryWindowStart),
        or(isNull(orders.customerConfirmationSentAt), isNull(orders.staffNotificationSentAt))
      )
    )
    .limit(limit)

  let attempted = 0
  for (const row of rows) {
    attempted += 1
    try {
      await sendOrderConfirmationEmails(row.id)
    } catch (error) {
      console.error('order_confirmation_retry_failed', { orderId: row.id, errorType: error instanceof Error ? error.name : 'unknown' })
      await recordAuditEvent(getDb(), {
        orderId: row.id,
        eventType: 'email_delivery_failed',
        metadata: { email: 'order_confirmation_retry', errorType: error instanceof Error ? error.name : 'unknown' }
      })
    }
  }
  return { scanned: rows.length, attempted }
}

export async function sendOrderPaymentReviewAlert(orderId: string, reason: string) {
  await sendStaffAlert('Order payment needs review', `Order ${orderId}: ${reason}`)
}

export async function sendEmailVerificationEmail(input: { name: string; email: string; token: string }) {
  const verificationUrl = `${getAppUrl()}/verify-email?token=${encodeURIComponent(input.token)}`
  const text = [`Hi ${input.name},`, '', `Verify your ${siteConfig.name} account email: ${verificationUrl}`, '', 'This link expires in 24 hours.'].join('\n')
  const html = baseLayout(
    'Verify your email',
    `<p>Hi ${escapeHtml(input.name)},</p><p>Verify your email address so orders associated with this email can safely appear in your account.</p><p><a href="${escapeHtml(verificationUrl)}" style="display:inline-block;background:#c65335;color:#ffffff;text-decoration:none;padding:13px 18px;border-radius:999px;font-weight:700">Verify email</a></p><p style="font-size:13px;color:#62755f">This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>`
  )
  await sendEmail({ to: input.email, subject: `Verify your ${siteConfig.name} email`, html, text, developmentPreview: verificationUrl })
}
