import 'server-only'

import { inArray } from 'drizzle-orm'
import { getShippingFlatRateCents, storeConfig } from '@/lib/server/config/store'
import { getDb } from '@/lib/server/db/client'
import { products } from '@/lib/server/db/schema'
import { productToDTO } from '@/lib/server/services/catalog'
import { ServiceError } from '@/lib/server/services/http'
import type { CartItemInput } from '@/lib/shared/schemas/store'
import type { CartIssueDTO, CartLineDTO, CartQuoteDTO } from '@/lib/shared/types/store'

function aggregateItems(items: CartItemInput[]) {
  const quantities = new Map<string, number>()
  for (const item of items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity)
  return [...quantities.entries()].map(([productId, quantity]) => ({ productId, quantity }))
}

export async function quoteCart(items: CartItemInput[]): Promise<CartQuoteDTO> {
  const aggregated = aggregateItems(items)
  const rows = aggregated.length
    ? await getDb().select().from(products).where(inArray(products.id, aggregated.map((item) => item.productId)))
    : []
  const productsById = new Map(rows.map((product) => [product.id, product]))
  const lines: CartLineDTO[] = []
  const issues: CartIssueDTO[] = []

  for (const item of aggregated) {
    const product = productsById.get(item.productId)
    if (!product || !product.active) {
      issues.push({
        productId: item.productId,
        productName: product?.name ?? 'Unavailable product',
        code: 'unavailable',
        message: 'This product is no longer available.',
        availableQuantity: 0
      })
      continue
    }

    if (item.quantity > storeConfig.maximumItemQuantity || product.inventoryCount < item.quantity) {
      issues.push({
        productId: product.id,
        productName: product.name,
        code: 'insufficient_inventory',
        message:
          item.quantity > storeConfig.maximumItemQuantity
            ? `Only ${storeConfig.maximumItemQuantity} units can be purchased at once.`
            : `Only ${product.inventoryCount} ${product.inventoryCount === 1 ? 'unit is' : 'units are'} available.`,
        availableQuantity: Math.max(0, Math.min(product.inventoryCount, storeConfig.maximumItemQuantity))
      })
    }

    lines.push({
      product: productToDTO(product),
      quantity: item.quantity,
      lineTotalCents: product.priceCents * item.quantity
    })
  }

  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0)
  const shippingCents = lines.length > 0 ? getShippingFlatRateCents() : 0
  return {
    lines,
    issues,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    currency: storeConfig.currency
  }
}

export async function quoteCartForCheckout(items: CartItemInput[]) {
  const quote = await quoteCart(items)
  if (quote.subtotalCents > storeConfig.maximumOrderSubtotalCents) {
    throw new ServiceError(409, 'cart_total_exceeded', 'This cart exceeds the maximum supported order total. Split the purchase into smaller orders.')
  }
  if (quote.lines.length === 0) {
    throw new ServiceError(409, 'cart_empty', 'Your cart does not contain any available products.')
  }
  if (quote.issues.length > 0) {
    throw new ServiceError(409, 'cart_validation_failed', 'Some cart items are no longer available in the requested quantity.', { issues: quote.issues })
  }
  return quote
}
