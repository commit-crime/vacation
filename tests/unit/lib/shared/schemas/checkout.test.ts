import { describe, expect, it } from 'vitest'
import { adminProductInputSchema, cartQuoteRequestSchema, storeCheckoutRequestSchema } from '@/lib/shared/schemas/store'

const productId = crypto.randomUUID()

describe('store checkout schemas', () => {
  it('accepts a valid cart quote request', () => {
    const parsed = cartQuoteRequestSchema.parse({ items: [{ productId, quantity: 2 }] })
    expect(parsed.items[0]?.quantity).toBe(2)
  })

  it('rejects empty carts, invalid product ids, and excess quantities', () => {
    expect(cartQuoteRequestSchema.safeParse({ items: [] }).success).toBe(false)
    expect(cartQuoteRequestSchema.safeParse({ items: [{ productId: 'not-a-uuid', quantity: 1 }] }).success).toBe(false)
    expect(cartQuoteRequestSchema.safeParse({ items: [{ productId, quantity: 21 }] }).success).toBe(false)
  })

  it('accepts checkout customer details and rejects unexpected keys', () => {
    const valid = {
      items: [{ productId, quantity: 1 }],
      customer: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 555 0100' },
      shippingAddress: {
        name: 'Ada Lovelace',
        line1: '100 Test Street',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US'
      },
      idempotencyKey: crypto.randomUUID()
    }
    expect(storeCheckoutRequestSchema.safeParse(valid).success).toBe(true)
    expect(storeCheckoutRequestSchema.safeParse({ ...valid, priceCents: 1 }).success).toBe(false)
    expect(storeCheckoutRequestSchema.safeParse({ ...valid, idempotencyKey: '00000000-0000-0000-0000-000000000000' }).success).toBe(false)
    expect(storeCheckoutRequestSchema.safeParse({ ...valid, shippingAddress: { ...valid.shippingAddress, country: 'CA' } }).success).toBe(false)
    expect(storeCheckoutRequestSchema.safeParse({ ...valid, shippingAddress: { ...valid.shippingAddress, postalCode: 'not a postal code!' } }).success).toBe(false)
  })
})

describe('admin product schema', () => {
  const validProduct = {
    slug: 'linen-journal',
    name: 'Linen Journal',
    summary: 'A useful summary for the product.',
    description: 'A useful longer description for the product.',
    category: 'Paper goods',
    imagePath: '/media/products/travel-journal.svg',
    imageAlt: 'Linen journal product image',
    priceCents: 2800,
    compareAtPriceCents: 3400,
    inventoryCount: 4,
    active: true,
    featured: false
  }

  it('accepts local media paths and HTTPS image URLs', () => {
    expect(adminProductInputSchema.safeParse(validProduct).success).toBe(true)
    expect(adminProductInputSchema.safeParse({ ...validProduct, imagePath: 'https://images.example.com/journal.png' }).success).toBe(true)
  })

  it('rejects insecure, traversing, or non-media image paths', () => {
    expect(adminProductInputSchema.safeParse({ ...validProduct, imagePath: 'http://images.example.com/journal.png' }).success).toBe(false)
    expect(adminProductInputSchema.safeParse({ ...validProduct, imagePath: '/media/../secret.png' }).success).toBe(false)
    expect(adminProductInputSchema.safeParse({ ...validProduct, imagePath: '/other/image.png' }).success).toBe(false)
  })

  it('rejects invalid slugs, compare-at prices below sale price, and unknown keys', () => {
    expect(adminProductInputSchema.safeParse({ ...validProduct, slug: 'Invalid Slug' }).success).toBe(false)
    expect(adminProductInputSchema.safeParse({ ...validProduct, compareAtPriceCents: 2700 }).success).toBe(false)
    expect(adminProductInputSchema.safeParse({ ...validProduct, unexpected: true }).success).toBe(false)
  })
})
