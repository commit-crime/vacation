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

export function OfferingDetail({ offering, policySummary }: { offering: OfferingConfig; policySummary: string }) {
  const listingHref = offering.type === 'package' ? '/packages' : '/rentals'
  const listingLabel = offering.type === 'package' ? 'Back to packages' : 'Back to rentals'
  const secondImage = offering.imageKeys[1] ?? offering.imageKeys[0]
  const secondAlt = offering.imageAlts[1] ?? offering.imageAlts[0] ?? offering.title

  return (
    <main id="main-content" className="bg-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(structuredDataForOffering(offering))} />
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <Link href={listingHref} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-pine hover:bg-ink/7">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {listingLabel}
        </Link>
        <div className="mt-6 grid gap-10 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
          <div>
            <MotionReveal>
              <div className="relative aspect-[16/10] overflow-hidden rounded-[2.5rem] shadow-xl">
                <Image src={offering.imageKeys[0] ?? ''} alt={offering.imageAlts[0] ?? offering.title} fill priority sizes="(min-width: 1024px) 65vw, 100vw" className="object-cover" />
              </div>
            </MotionReveal>
            <div className="mt-8 max-w-3xl">
              <p className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.18em] text-coral"><MapPin className="h-4 w-4" aria-hidden />{offering.destination}</p>
              <h1 className="mt-3 font-display text-5xl font-black leading-[0.98] tracking-tight text-ink sm:text-6xl">{offering.title}</h1>
              <p className="mt-5 text-xl leading-8 text-ink/72">{offering.summary}</p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <CalendarDays className="h-6 w-6 text-coral" aria-hidden />
                <h2 className="mt-3 text-sm font-black uppercase tracking-[0.14em] text-ink/60">{offering.type === 'package' ? 'Fixed dates' : 'Flexible dates'}</h2>
                <p className="mt-2 font-bold text-ink">{offering.type === 'package' ? 'Choose a scheduled departure.' : `Stay ${offering.minNights}–${offering.maxNights} nights.`}</p>
              </div>
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <Users className="h-6 w-6 text-coral" aria-hidden />
                <h2 className="mt-3 text-sm font-black uppercase tracking-[0.14em] text-ink/60">Group size</h2>
                <p className="mt-2 font-bold text-ink">{offering.type === 'package' ? `${offering.minGuests}–${offering.maxGuests} travelers per booking` : `Up to ${offering.maxGuests} guests`}</p>
              </div>
              <div className="rounded-3xl bg-white p-5 shadow-sm">
                <ShieldCheck className="h-6 w-6 text-coral" aria-hidden />
                <h2 className="mt-3 text-sm font-black uppercase tracking-[0.14em] text-ink/60">Secure checkout</h2>
                <p className="mt-2 font-bold text-ink">Stripe-hosted payment with policy review first.</p>
              </div>
            </div>

            <section aria-labelledby="about-offering" className="mt-12 rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
              <h2 id="about-offering" className="font-display text-3xl font-black text-ink">The experience</h2>
              <p className="mt-4 leading-8 text-ink/75">{offering.description}</p>
              <div className="mt-8 grid gap-8 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-[0.18em] text-coral">Highlights</h3>
                  <ul className="mt-4 space-y-3">
                    {offering.highlights.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-6 text-ink/75"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-pine" aria-hidden />{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-[0.18em] text-coral">Included</h3>
                  <ul className="mt-4 space-y-3">
                    {offering.inclusions.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-6 text-ink/75"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-pine" aria-hidden />{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {offering.type === 'package' ? (
              <section aria-labelledby="departures" className="mt-8 rounded-[2rem] bg-pine p-6 text-shell shadow-sm sm:p-8">
                <h2 id="departures" className="font-display text-3xl font-black">Departures and pricing</h2>
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {offering.departures.filter((departure) => departure.active).map((departure) => (
                    <div key={departure.id} className="rounded-3xl border border-shell/15 p-5">
                      <p className="font-bold">{displayDateRange(departure.startDate, departure.endDate)}</p>
                      <p className="mt-2 text-2xl font-black text-sun">{formatMoney(departure.pricePerPersonCents)} <span className="text-sm font-bold text-shell/70">per person</span></p>
                      <p className="mt-2 text-sm text-shell/70">Capacity: {departure.capacity} travelers</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section aria-labelledby="rental-rules" className="mt-8 rounded-[2rem] bg-pine p-6 text-shell shadow-sm sm:p-8">
                <h2 id="rental-rules" className="font-display text-3xl font-black">Stay rules and pricing</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {pricingFacts(offering).map((fact) => (
                    <p key={fact} className="rounded-3xl border border-shell/15 p-5 font-bold">{fact}</p>
                  ))}
                </div>
                {offering.blackoutRanges.length > 0 ? (
                  <p className="mt-5 text-sm text-shell/72">Blackout dates apply to select windows and are enforced automatically during checkout.</p>
                ) : null}
              </section>
            )}

            <section aria-labelledby="policy" className="mt-8 rounded-[2rem] border border-coral/25 bg-[#fff7ef] p-6 sm:p-8">
              <h2 id="policy" className="font-display text-3xl font-black text-ink">Cancellation policy</h2>
              <p className="mt-3 leading-7 text-ink/75">{policySummary} You will be asked to acknowledge this policy before being redirected to Stripe Checkout.</p>
            </section>

            <div className="relative mt-8 aspect-[16/8] overflow-hidden rounded-[2rem] shadow-lg">
              <Image src={secondImage ?? ''} alt={secondAlt} fill sizes="(min-width: 1024px) 65vw, 100vw" className="object-cover" />
            </div>
          </div>
          <BookingPanel offering={offering} policySummary={policySummary} />
        </div>
      </section>
    </main>
  )
}
