import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, MapPin } from 'lucide-react'
import type { OfferingConfig } from '@/lib/shared/types/offerings'
import { displayDateRange } from '@/lib/shared/utils/dates'
import { formatMoney } from '@/lib/shared/utils/money'

function priceLabel(offering: OfferingConfig) {
  if (offering.type === 'rental') return `${formatMoney(offering.nightlyRateCents)} / night`
  const active = offering.departures.filter((departure) => departure.active)
  const lowest = Math.min(...active.map((departure) => departure.pricePerPersonCents))
  return `from ${formatMoney(lowest)} / person`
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

  return (
    <Link href={href} className="group grid overflow-hidden border border-ink/15 bg-porcelain transition duration-300 hover:border-pine/45 hover:shadow-[0_28px_80px_rgb(20_33_28/0.13)] md:grid-cols-[0.9fr_1.1fr]">
      <div className="media-texture relative min-h-64 overflow-hidden md:min-h-full">
        <Image src={image} alt={alt} fill priority={priority} sizes="(min-width: 1024px) 38vw, 100vw" className="object-cover transition duration-700 group-hover:scale-[1.055]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/32 via-transparent to-transparent" aria-hidden />
        <div className="absolute left-4 top-4 border border-porcelain/40 bg-pine/78 px-3 py-2 editorial-label text-porcelain backdrop-blur-sm">{offering.type === 'package' ? 'Guided package' : 'Private rental'}</div>
      </div>
      <div className="flex min-h-72 flex-col p-5 sm:p-7">
        <div className="flex items-start justify-between gap-5">
          <div>
            <p className="flex items-center gap-1.5 text-[0.76rem] font-extrabold uppercase tracking-[0.16em] text-moss"><MapPin className="h-4 w-4" aria-hidden />{offering.destination}</p>
            <h3 className="mt-3 font-display text-4xl leading-[0.92] tracking-[-0.04em] text-ink sm:text-5xl">{offering.title}</h3>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-ink/20 text-pine transition group-hover:border-coral group-hover:bg-coral group-hover:text-white" aria-hidden>
            <ArrowUpRight className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-7 text-ink/68">{offering.summary}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-ink/15 pt-5">
          <div>
            <p className="editorial-label text-moss">{offering.type === 'package' ? 'Departure' : 'Stay shape'}</p>
            <p className="mt-2 text-sm font-extrabold text-pine">{dateLabel(offering)}</p>
          </div>
          <p className="font-display text-3xl leading-none tracking-[-0.035em] text-coral">{priceLabel(offering)}</p>
        </div>
      </div>
    </Link>
  )
}
