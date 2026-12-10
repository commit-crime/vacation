import type { MetadataRoute } from 'next'
import { packageOfferings, rentalOfferings } from '@/lib/server/config/offerings'
import { getAppUrl } from '@/lib/server/config/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getAppUrl()
  const staticRoutes = ['', '/packages', '/rentals', '/custom-trip', '/faq'].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.8
  }))
  const packageRoutes = packageOfferings().map((offering) => ({
    url: `${base}/packages/${offering.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9
  }))
  const rentalRoutes = rentalOfferings().map((offering) => ({
    url: `${base}/rentals/${offering.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9
  }))
  return [...staticRoutes, ...packageRoutes, ...rentalRoutes]
}
