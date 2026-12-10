import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, MapPin, Users } from 'lucide-react'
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
    <Link href={href} className="group block overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image src={image} alt={alt} fill priority={priority} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-[1.04]" />
        <div className="absolute left-4 top-4 rounded-full bg-shell/92 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-pine">{offering.type === 'package' ? 'Guided package' : 'Private rental'}</div>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1 text-sm font-bold text-moss"><MapPin className="h-4 w-4" aria-hidden />{offering.destination}</p>
            <h3 className="mt-2 font-display text-2xl font-black leading-tight text-ink">{offering.title}</h3>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-pine transition group-hover:bg-coral group-hover:text-white" aria-hidden>
            <ArrowUpRight className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-ink/70">{offering.summary}</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4 text-sm">
          <span className="flex items-center gap-2 font-bold text-pine"><Users className="h-4 w-4" aria-hidden />{dateLabel(offering)}</span>
          <span className="font-black text-coral">{priceLabel(offering)}</span>
        </div>
      </div>
    </Link>
  )
}
