import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OfferingDetail } from '@/features/marketing/components/offering-detail'
import { cancellationPolicySummary, getPackageBySlug, packageOfferings } from '@/lib/server/config/offerings'
import { getAppUrl } from '@/lib/server/config/site'

export function generateStaticParams() {
  return packageOfferings().map((offering) => ({ slug: offering.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const offering = getPackageBySlug(slug)
  if (!offering) return {}
  const url = `${getAppUrl()}/packages/${offering.slug}`
  return {
    title: offering.title,
    description: offering.summary,
    alternates: { canonical: url },
    openGraph: {
      title: offering.title,
      description: offering.summary,
      url,
      type: 'website',
      images: [{ url: offering.imageKeys[0] ?? '/media/brand/hero-home.jpg', width: 1400, height: 933, alt: offering.imageAlts[0] ?? offering.title }]
    }
  }
}

export default async function PackageDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const offering = getPackageBySlug(slug)
  if (!offering) notFound()
  return <OfferingDetail offering={offering} policySummary={cancellationPolicySummary(offering.cancellationPolicy)} />
}
