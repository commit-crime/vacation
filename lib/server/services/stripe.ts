import 'server-only'

import Stripe from 'stripe'
import { getAppUrl } from '@/lib/server/config/site'
import type { Reservation } from '@/lib/server/db/schema'
import type { ShippingAddressInput } from '@/lib/shared/schemas/store'
import type { PriceBreakdown } from '@/lib/shared/types/booking'

type GlobalWithStripe = typeof globalThis & { __vacationStripe?: Stripe }
const globalForStripe = globalThis as GlobalWithStripe

export function getStripe() {
  if (!globalForStripe.__vacationStripe) {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) throw new Error('STRIPE_SECRET_KEY is not configured')
    globalForStripe.__vacationStripe = new Stripe(secretKey)
  }
  return globalForStripe.__vacationStripe
}

export function checkoutExpiryTimes(now = new Date()) {
  const checkoutExpiresAt = new Date(now.getTime() + 31 * 60 * 1000)
  const holdExpiresAt = new Date(checkoutExpiresAt.getTime() + 15 * 60 * 1000)
  return { checkoutExpiresAt, holdExpiresAt }
}

function metadataForReservation(reservation: Reservation) {
  return {
    reservationId: reservation.id,
    offeringId: reservation.offeringId,
    offeringTitle: reservation.offeringTitle,
    offeringType: reservation.offeringType,
    departureId: reservation.departureId ?? '',
    startDate: reservation.startDate,
    endDate: reservation.endDate,
    guestCount: String(reservation.guestCount)
  }
}

export async function createCheckoutSession(input: {
  reservation: Reservation
  pricing: PriceBreakdown
  checkoutExpiresAt: Date
  idempotencyKey: string
}) {
  const { reservation, pricing } = input
  const appUrl = getAppUrl()
  const metadata = metadataForReservation(reservation)
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: pricing.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: pricing.unitAmountCents,
        product_data: {
          name: reservation.offeringTitle,
          description:
            reservation.offeringType === 'package'
              ? `${reservation.startDate} to ${reservation.endDate}; per traveler`
              : `${reservation.startDate} to ${reservation.endDate}; nightly rate`,
          metadata
        }
      }
    }
  ]

  if (reservation.offeringType === 'rental' && pricing.fixedFeeCents > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: pricing.fixedFeeCents,
        product_data: {
          name: `${reservation.offeringTitle} cleaning and booking fee`,
          metadata
        }
      }
    })
  }

  return getStripe().checkout.sessions.create(
    {
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      line_items: lineItems,
      client_reference_id: reservation.id,
      metadata,
      customer_email: reservation.customerEmail,
      success_url: `${appUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/booking/cancelled?reservation=${reservation.id}`,
      expires_at: Math.floor(input.checkoutExpiresAt.getTime() / 1000),
      payment_intent_data: { metadata }
    },
    { idempotencyKey: input.idempotencyKey }
  )
}

export async function retrieveCheckoutSession(sessionId: string) {
  return getStripe().checkout.sessions.retrieve(sessionId, {
    expand: ['payment_intent.latest_charge']
  })
}

export async function expireCheckoutSession(sessionId: string) {
  return getStripe().checkout.sessions.expire(sessionId)
}

export async function createRefund(input: { paymentIntentId: string; amountCents: number; reservationId: string }) {
  return getStripe().refunds.create(
    {
      payment_intent: input.paymentIntentId,
      amount: input.amountCents,
      metadata: { reservationId: input.reservationId }
    },
    { idempotencyKey: `cancel-refund-${input.reservationId}` }
  )
}

export async function createStoreCheckoutSession(input: {
  orderId: string
  orderNumber: string
  customerEmail: string
  customerPhone?: string | null
  shippingAddress: ShippingAddressInput
  lines: Array<{ productId: string; productName: string; quantity: number; unitPriceCents: number }>
  shippingCents: number
  checkoutExpiresAt: Date
  idempotencyKey: string
}) {
  const appUrl = getAppUrl()
  const metadata = {
    storeOrderId: input.orderId,
    orderNumber: input.orderNumber,
    checkoutKind: 'store_order'
  }
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = input.lines.map((line) => ({
    quantity: line.quantity,
    price_data: {
      currency: 'usd',
      unit_amount: line.unitPriceCents,
      product_data: {
        name: line.productName,
        metadata: { productId: line.productId, storeOrderId: input.orderId }
      }
    }
  }))

  return getStripe().checkout.sessions.create(
    {
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      line_items: lineItems,
      client_reference_id: input.orderId,
      metadata,
      customer_email: input.customerEmail,
      success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/checkout/cancelled`,
      expires_at: Math.floor(input.checkoutExpiresAt.getTime() / 1000),
      payment_intent_data: {
        metadata,
        shipping: {
          name: input.shippingAddress.name,
          ...(input.customerPhone ? { phone: input.customerPhone } : {}),
          address: {
            line1: input.shippingAddress.line1,
            ...(input.shippingAddress.line2 ? { line2: input.shippingAddress.line2 } : {}),
            city: input.shippingAddress.city,
            state: input.shippingAddress.state,
            postal_code: input.shippingAddress.postalCode,
            country: input.shippingAddress.country
          }
        }
      },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: 'Standard shipping',
            fixed_amount: { amount: input.shippingCents, currency: 'usd' },
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 3 },
              maximum: { unit: 'business_day', value: 7 }
            }
          }
        }
      ]
    },
    { idempotencyKey: input.idempotencyKey }
  )
}
