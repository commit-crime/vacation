import type { MetadataRoute } from 'next'
import { getAppUrl } from '@/lib/server/config/site'

export default function robots(): MetadataRoute.Robots {
  const base = getAppUrl()
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/booking/', '/cancel/']
    },
    sitemap: `${base}/sitemap.xml`
  }
}
