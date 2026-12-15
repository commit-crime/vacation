import { z } from 'zod'
import { MAX_CART_ITEM_QUANTITY } from '@/lib/shared/constants/store'
import { customerSchema, shippingAddressSchema } from '@/lib/shared/schemas/common'
import { storeFulfillmentStatuses } from '@/lib/shared/types/store'

export const cartItemSchema = z
  .object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(MAX_CART_ITEM_QUANTITY)
  })
  .strict()

export const cartQuoteRequestSchema = z
  .object({
    items: z.array(cartItemSchema).min(1, 'Add at least one item to the cart.').max(40)
  })
  .strict()

export const storeCheckoutRequestSchema = z
  .object({
    items: z.array(cartItemSchema).min(1).max(40),
    customer: customerSchema,
    shippingAddress: shippingAddressSchema,
    idempotencyKey: z.uuidv4()
  })
  .strict()

const localImagePathSchema = z.string().trim().max(500).regex(/^\/media\/[a-zA-Z0-9/._-]+$/, 'Use a local /media path or an https URL.').refine((value) => !value.includes('..'), 'Local image paths cannot contain parent directory traversal.')
const remoteImagePathSchema = z.string().trim().url('Use a local path beginning with / or an https URL.').max(500).startsWith('https://', 'Only https image URLs are supported.')

export const adminProductInputSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens.'),
    summary: z.string().trim().min(10).max(280),
    description: z.string().trim().min(20).max(6000),
    category: z.string().trim().min(2).max(80),
    imagePath: z.union([localImagePathSchema, remoteImagePathSchema]),
    imageAlt: z.string().trim().min(2).max(220),
    priceCents: z.number().int().min(1).max(10_000_000),
    compareAtPriceCents: z.number().int().min(1).max(10_000_000).nullable(),
    inventoryCount: z.number().int().min(0).max(1_000_000),
    active: z.boolean(),
    featured: z.boolean()
  })
  .strict()
  .refine((value) => value.compareAtPriceCents === null || value.compareAtPriceCents > value.priceCents, {
    message: 'Compare-at price must be higher than the sale price.',
    path: ['compareAtPriceCents']
  })

export const adminOrderUpdateSchema = z
  .object({
    fulfillmentStatus: z.enum(storeFulfillmentStatuses)
  })
  .strict()

export type CartItemInput = z.infer<typeof cartItemSchema>
export type CartQuoteRequestInput = z.infer<typeof cartQuoteRequestSchema>
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>
export type StoreCheckoutRequestInput = z.infer<typeof storeCheckoutRequestSchema>
export type AdminProductInput = z.infer<typeof adminProductInputSchema>
export type AdminOrderUpdateInput = z.infer<typeof adminOrderUpdateSchema>
