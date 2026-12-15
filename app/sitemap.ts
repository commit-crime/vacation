import type { MetadataRoute } from 'next'
import { getAppUrl } from '@/lib/server/config/site'
import { listActiveProducts } from '@/lib/server/services/catalog'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getAppUrl()
  const staticRoutes = ['', '/shop', '/faq'].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.8
  }))
  try {
    const products = await listActiveProducts()
    const productRoutes = products.map((product) => ({
      url: `${base}/shop/${product.slug}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.9
    }))
    return [...staticRoutes, ...productRoutes]
  } catch (error) {
    console.error('sitemap_products_unavailable', { errorType: error instanceof Error ? error.name : 'unknown' })
    return staticRoutes
  }
}
