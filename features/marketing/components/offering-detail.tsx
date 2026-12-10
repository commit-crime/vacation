import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, BadgeCheck, CalendarDays, MapPin, ShieldCheck, Users } from 'lucide-react'
import { BookingPanel } from '@/features/booking/components/booking-panel'
import { getAppUrl } from '@/lib/server/config/site'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import type { OfferingConfig } from '@/lib/shared/types/offerings'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

function structuredDataForOffering(offering: OfferingConfig) {
  const baseUrl = getAppUrl()
  const price = offering.type === 'rental' ? offering.nightlyRateCents / 100 : Math.min(...offering.departures.map((departure) => departure.pricePerPersonCents)) / 100
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: offering.title,
    description: offering.summary,
    image: offering.imageKeys.map((key) => `${baseUrl}${key}`),
    brand: { '@type': 'Brand', name: 'Golden Hour Travel Co.' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'USD',
      price: price.toFixed(2),
      availability: 'https://schema.org/LimitedAvailability',
      url: `${baseUrl}/${offering.type === 'package' ? 'packages' : 'rentals'}/${offering.slug}`
    }
  }
}

function jsonLdScript(value: unknown) {
  return { __html: JSON.stringify(value).replaceAll('<', '\\u003c') }
}

function pricingFacts(offering: OfferingConfig) {
  if (offering.type === 'rental') {
    return [
      `${formatMoney(offering.nightlyRateCents)} per night`,
      offering.fixedFeeCents > 0 ? `${formatMoney(offering.fixedFeeCents)} fixed cleaning/booking fee` : 'No fixed booking fee',
      `${offering.minNights}–${offering.maxNights} night stays`,
      `Up to ${offering.maxGuests} guests`
    ]
  }
  return [
    'Per-person pricing by departure',
    `${offering.minGuests}–${offering.maxGuests} travelers per booking`,
    'Fixed departures with capacity limits',
    'Full payment in USD'
  ]
}

function DetailFact({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="border-l border-ink/16 pl-5">
      <Icon className="h-5 w-5 text-coral" aria-hidden />
      <h2 className="mt-3 editorial-label text-ink/52">{label}</h2>
      <p className="mt-2 text-sm font-extrabold leading-6 text-ink">{value}</p>
    </div>
  )
}

export function OfferingDetail({ offering, policySummary }: { offering: OfferingConfig; policySummary: string }) {
  const listingHref = offering.type === 'package' ? '/packages' : '/rentals'
  const listingLabel = offering.type === 'package' ? 'Back to packages' : 'Back to rentals'
  const secondImage = offering.imageKeys[1] ?? offering.imageKeys[0]
  const secondAlt = offering.imageAlts[1] ?? offering.imageAlts[0] ?? offering.title

  return (
    <main id="main-content" className="texture-grain bg-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(structuredDataForOffering(offering))} />
      <section className="mx-auto max-w-[92rem] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pb-24">
        <Link href={listingHref} className="link-underline inline-flex items-center gap-2 py-3 text-[0.74rem] font-extrabold uppercase tracking-[0.16em] text-pine hover:text-coral">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {listingLabel}
        </Link>

        <div className="mt-5 grid gap-10 xl:grid-cols-[minmax(0,1.08fr)_26rem] xl:items-start">
          <div className="min-w-0">
            <MotionReveal>
              <div className="grid gap-7 border-b border-ink/16 pb-8 lg:grid-cols-[0.72fr_1fr] lg:items-end">
                <div>
                  <p className="flex items-center gap-2 editorial-label text-coral"><MapPin className="h-4 w-4" aria-hidden />{offering.destination}</p>
                  <h1 className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.055em] text-ink sm:text-7xl">{offering.title}</h1>
                </div>
                <p className="max-w-xl text-lg leading-8 text-ink/70 lg:justify-self-end">{offering.summary}</p>
              </div>
              <div className="image-mat mt-8">
                <div className="media-texture relative aspect-[16/10] overflow-hidden rounded-sm">
                  <Image src={offering.imageKeys[0] ?? ''} alt={offering.imageAlts[0] ?? offering.title} fill priority sizes="(min-width: 1280px) 62vw, 100vw" className="image-fill object-cover" />
                </div>
              </div>
            </MotionReveal>

            <div className="mt-10 grid gap-7 border-y border-ink/16 py-7 sm:grid-cols-3">
              <DetailFact icon={CalendarDays} label={offering.type === 'package' ? 'Fixed dates' : 'Flexible dates'} value={offering.type === 'package' ? 'Choose a scheduled departure.' : `Stay ${offering.minNights}–${offering.maxNights} nights.`} />
              <DetailFact icon={Users} label="Group size" value={offering.type === 'package' ? `${offering.minGuests}–${offering.maxGuests} travelers per booking` : `Up to ${offering.maxGuests} guests`} />
              <DetailFact icon={ShieldCheck} label="Secure checkout" value="Stripe-hosted payment with policy review first." />
            </div>

            <section aria-labelledby="about-offering" className="mt-12 grid gap-8 lg:grid-cols-[0.72fr_1.28fr]">
              <div>
                <p className="editorial-label text-coral">The experience</p>
                <h2 id="about-offering" className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink">What makes it worth the trip.</h2>
              </div>
              <div>
                <p className="leading-8 text-ink/74">{offering.description}</p>
                <div className="mt-8 grid gap-8 md:grid-cols-2">
                  <div>
                    <h3 className="editorial-label text-moss">Highlights</h3>
                    <ul className="mt-4 space-y-3 border-t border-ink/14 pt-4">
                      {offering.highlights.map((item) => (
                        <li key={item} className="flex gap-3 text-sm leading-6 text-ink/75"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-pine" aria-hidden />{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="editorial-label text-moss">Included</h3>
                    <ul className="mt-4 space-y-3 border-t border-ink/14 pt-4">
                      {offering.inclusions.map((item) => (
                        <li key={item} className="flex gap-3 text-sm leading-6 text-ink/75"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-pine" aria-hidden />{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            {offering.type === 'package' ? (
              <section aria-labelledby="departures" className="contour-lines mt-12 bg-pine p-6 text-shell sm:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-shell/16 pb-5 sm:flex-row sm:items-end">
                  <div>
                    <p className="editorial-label text-sun">Capacity-controlled departures</p>
                    <h2 id="departures" className="mt-2 font-display text-5xl leading-[0.9] tracking-[-0.045em]">Departures and pricing</h2>
                  </div>
                  <p className="max-w-sm text-sm leading-6 text-shell/64">Prices are recalculated server-side before checkout. Browser values are never trusted.</p>
                </div>
                <div className="grid divide-y divide-shell/14 md:grid-cols-2 md:divide-x md:divide-y-0">
                  {offering.departures.filter((departure) => departure.active).map((departure) => (
                    <div key={departure.id} className="py-6 md:px-7 md:first:pl-0">
                      <p className="editorial-label text-shell/52">{displayDateRange(departure.startDate, departure.endDate)}</p>
                      <p className="mt-3 font-display text-5xl leading-none tracking-[-0.04em] text-sun">{formatMoney(departure.pricePerPersonCents)}</p>
                      <p className="mt-2 text-sm text-shell/70">per person · capacity {departure.capacity} travelers</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section aria-labelledby="rental-rules" className="contour-lines mt-12 bg-pine p-6 text-shell sm:p-8">
                <p className="editorial-label text-sun">Simple, flat pricing</p>
                <h2 id="rental-rules" className="mt-2 font-display text-5xl leading-[0.9] tracking-[-0.045em]">Stay rules and pricing</h2>
                <div className="mt-7 grid gap-px border border-shell/16 bg-shell/16 sm:grid-cols-2">
                  {pricingFacts(offering).map((fact) => (
                    <p key={fact} className="bg-pine p-5 text-sm font-extrabold leading-6">{fact}</p>
                  ))}
                </div>
                {offering.blackoutRanges.length > 0 ? (
                  <p className="mt-5 text-sm text-shell/72">Blackout dates apply to select windows and are enforced automatically during checkout.</p>
                ) : null}
              </section>
            )}

            <section aria-labelledby="policy" className="mt-12 border-l-2 border-coral bg-sand/70 p-6 sm:p-8">
              <p className="editorial-label text-coral">Before payment</p>
              <h2 id="policy" className="mt-2 font-display text-4xl leading-none tracking-[-0.035em] text-ink">Cancellation policy</h2>
              <p className="mt-4 max-w-3xl leading-7 text-ink/75">{policySummary} You will be asked to acknowledge this policy before being redirected to Stripe Checkout.</p>
            </section>

            <div className="image-mat mt-12">
              <div className="media-texture relative aspect-[16/8] overflow-hidden rounded-sm">
                <Image src={secondImage ?? ''} alt={secondAlt} fill sizes="(min-width: 1280px) 62vw, 100vw" className="image-fill object-cover" />
              </div>
            </div>
          </div>
          <BookingPanel offering={offering} policySummary={policySummary} />
        </div>
      </section>
    </main>
  )
}
