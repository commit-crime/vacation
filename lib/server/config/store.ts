import 'server-only'

import { MAX_CART_ITEM_QUANTITY } from '@/lib/shared/constants/store'

export const storeConfig = {
  currency: 'usd' as const,
  shippingDisplayName: 'Standard shipping',
  defaultShippingCents: 0,
  maximumItemQuantity: MAX_CART_ITEM_QUANTITY,
  maximumOrderSubtotalCents: 10_000_000
}

export function getShippingFlatRateCents() {
  const configured = process.env.SHIPPING_FLAT_RATE_CENTS
  if (!configured) return storeConfig.defaultShippingCents
  if (!/^\d+$/.test(configured.trim())) throw new Error('SHIPPING_FLAT_RATE_CENTS must be a nonnegative integer cent amount')
  const parsed = Number.parseInt(configured.trim(), 10)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1_000_000) {
    throw new Error('SHIPPING_FLAT_RATE_CENTS must be a nonnegative integer cent amount')
  }
  return parsed
}
