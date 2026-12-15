import 'server-only'

import { and, asc, desc, eq, ne } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { isPostgresUniqueViolation } from '@/lib/server/db/errors'
import { products, type Product } from '@/lib/server/db/schema'
import { ServiceError } from '@/lib/server/services/http'
import type { AdminProductInput } from '@/lib/shared/schemas/store'
import type { ProductDTO } from '@/lib/shared/types/store'
import { isUuid } from '@/lib/shared/utils/uuid'

export function productToDTO(product: Product): ProductDTO {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    summary: product.summary,
    description: product.description,
    category: product.category,
    imagePath: product.imagePath,
    imageAlt: product.imageAlt,
    priceCents: product.priceCents,
    compareAtPriceCents: product.compareAtPriceCents,
    inventoryCount: product.inventoryCount,
    active: product.active,
    featured: product.featured
  }
}

function normalizedProductInput(input: AdminProductInput) {
  return {
    ...input,
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    summary: input.summary.trim(),
    description: input.description.trim(),
    category: input.category.trim(),
    imagePath: input.imagePath.trim(),
    imageAlt: input.imageAlt.trim()
  }
}

export async function listActiveProducts() {
  const rows = await getDb()
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(desc(products.featured), asc(products.category), asc(products.name))
  return rows.map(productToDTO)
}

export async function listFeaturedProducts(limit = 4) {
  const rows = await getDb()
    .select()
    .from(products)
    .where(and(eq(products.active, true), eq(products.featured, true)))
    .orderBy(asc(products.name))
    .limit(limit)
  return rows.map(productToDTO)
}

export async function getActiveProductBySlug(slug: string) {
  const rows = await getDb().select().from(products).where(and(eq(products.slug, slug), eq(products.active, true))).limit(1)
  return rows[0] ? productToDTO(rows[0]) : null
}

export async function listAllProductsForAdmin() {
  const rows = await getDb().select().from(products).orderBy(desc(products.updatedAt))
  return rows.map(productToDTO)
}

export async function getProductForAdmin(id: string) {
  if (!isUuid(id)) return null
  const rows = await getDb().select().from(products).where(eq(products.id, id)).limit(1)
  return rows[0] ? productToDTO(rows[0]) : null
}

async function assertSlugAvailable(slug: string, excludingProductId?: string) {
  const conditions = [eq(products.slug, slug)]
  if (excludingProductId) conditions.push(ne(products.id, excludingProductId))
  const rows = await getDb().select({ id: products.id }).from(products).where(and(...conditions)).limit(1)
  if (rows[0]) throw new ServiceError(409, 'slug_unavailable', 'Another product already uses this slug.')
}

export async function createProduct(input: AdminProductInput) {
  const values = normalizedProductInput(input)
  await assertSlugAvailable(values.slug)
  try {
    const rows = await getDb().insert(products).values(values).returning()
    if (!rows[0]) throw new ServiceError(500, 'product_create_failed', 'The product could not be created.')
    return productToDTO(rows[0])
  } catch (error) {
    if (isPostgresUniqueViolation(error)) throw new ServiceError(409, 'slug_unavailable', 'Another product already uses this slug.')
    throw error
  }
}

export async function updateProduct(id: string, input: AdminProductInput) {
  const values = normalizedProductInput(input)
  await assertSlugAvailable(values.slug, id)
  try {
    const rows = await getDb()
      .update(products)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning()
    if (!rows[0]) throw new ServiceError(404, 'product_not_found', 'The product could not be found.')
    return productToDTO(rows[0])
  } catch (error) {
    if (isPostgresUniqueViolation(error)) throw new ServiceError(409, 'slug_unavailable', 'Another product already uses this slug.')
    throw error
  }
}
