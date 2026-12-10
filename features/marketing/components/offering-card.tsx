import Link from 'next/link'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { ParallaxMedia } from '@/components/motion/parallax-media'
import type { OfferingConfig } from '@/lib/shared/types/offerings'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

function priceParts(offering: OfferingConfig) {
  if (offering.type === 'rental') return { prefix: '', amount: formatMoney(offering.nightlyRateCents), suffix: '/ night' }
  const active = offering.departures.filter((departure) => departure.active)
  const lowest = Math.min(...active.map((departure) => departure.pricePerPersonCents))
  return { prefix: 'from', amount: formatMoney(lowest), suffix: '/ person' }
}

function dateLabel(offering: OfferingConfig) {
  if (offering.type === 'rental') return `${offering.minNights}+ nights · sleeps ${offering.maxGuests}`
  const departure = offering.departures.find((candidate) => candidate.active)
  return departure ? displayDateRange(departure.startDate, departure.endDate) : 'Dates coming soon'
}

export function OfferingCard({ offering, priority = false }: { offering: OfferingConfig; priority?: boolean }) {
  const href = offering.type === 'package' ? `/packages/${offering.slug}` : `/rentals/${offering.slug}`
  const image = offering.imageKeys[0] ?? ''
  const alt = offering.imageAlts[0] ?? offering.title
  const price = priceParts(offering)

  return (
    <Link href={href} className="group relative block min-h-[31rem] overflow-hidden border border-ink/16 bg-pine text-shell shadow-[0_24px_70px_rgb(20_33_28/0.11)] transition duration-500 hover:border-coral/55 hover:shadow-[0_34px_100px_rgb(20_33_28/0.22)] lg:min-h-[36rem]">
      <ParallaxMedia
        src={image}
        alt={alt}
        priority={priority}
        sizes="(min-width: 1024px) 46vw, 100vw"
        strength={6}
        className="absolute inset-0"
        imageClassName="transition duration-700 group-hover:scale-[1.055]"
        overlayClassName="bg-[linear-gradient(180deg,rgb(8_31_26/0.12)_0%,rgb(8_31_26/0.04)_34%,rgb(8_31_26/0.82)_78%,rgb(8_31_26/0.94)_100%)]"
      />
      <div className="relative z-10 flex min-h-[31rem] flex-col p-5 sm:p-7 lg:min-h-[36rem]">
        <div className="flex items-start justify-between gap-4">
          <p className="border border-porcelain/28 bg-pine/55 px-3 py-2 editorial-label text-porcelain backdrop-blur-md">{offering.type === 'package' ? 'Guided package' : 'Private rental'}</p>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-porcelain/35 bg-pine/35 text-porcelain backdrop-blur-md transition duration-300 group-hover:border-coral group-hover:bg-coral group-hover:text-white" aria-hidden>
            <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>

        <div className="mt-auto">
          <p className="flex items-center gap-1.5 editorial-label text-sun"><MapPin className="h-4 w-4" aria-hidden />{offering.destination}</p>
          <h3 className="mt-3 max-w-xl font-display text-5xl leading-[0.86] tracking-[-0.045em] text-porcelain sm:text-6xl">{offering.title}</h3>
          <p className="mt-4 line-clamp-2 max-w-xl text-sm leading-7 text-shell/76 transition duration-500 group-hover:text-shell">{offering.summary}</p>
          <div className="mt-6 flex flex-col items-start gap-4 border-t border-shell/24 pt-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-label text-shell/52">{offering.type === 'package' ? 'Departure' : 'Stay shape'}</p>
              <p className="mt-2 text-sm font-extrabold text-porcelain">{dateLabel(offering)}</p>
            </div>
            <p className="font-display leading-none tracking-[-0.025em] text-sun">
              {price.prefix ? <span className="mr-2 align-middle text-xl italic text-shell/62">{price.prefix}</span> : null}
              <span className="text-4xl">{price.amount}</span>
              <span className="ml-2 align-middle text-xl italic text-shell/62">{price.suffix}</span>
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}
