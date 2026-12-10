import 'server-only'

import fs from 'node:fs'
import path from 'node:path'
import { DateTime } from 'luxon'
import { z } from 'zod'
import type {
  OfferingConfig,
  PackageOfferingConfig,
  PublicOfferingConfig,
  RentalOfferingConfig
} from '@/lib/shared/types/offerings'

const cancellationPolicySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('full_before_cutoff'), cutoffDays: z.number().int().min(0).max(365) }),
  z.object({ mode: z.literal('non_refundable') })
])

const baseOfferingSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  active: z.boolean(),
  title: z.string().min(1),
  destination: z.string().min(1),
  summary: z.string().min(1),
  description: z.string().min(1),
  imageKeys: z.array(z.string().regex(/^\/media\//)).min(1),
  imageAlts: z.array(z.string().min(1)).min(1),
  timezone: z.string().min(1),
  cancellationPolicy: cancellationPolicySchema,
  highlights: z.array(z.string().min(1)).min(1),
  inclusions: z.array(z.string().min(1)).min(1)
})

const departureSchema = z.object({
  id: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  capacity: z.number().int().positive(),
  pricePerPersonCents: z.number().int().positive(),
  active: z.boolean()
})

const packageSchema = baseOfferingSchema.extend({
  type: z.literal('package'),
  minGuests: z.number().int().positive(),
  maxGuests: z.number().int().positive(),
  departures: z.array(departureSchema).min(1)
})

const rentalSchema = baseOfferingSchema.extend({
  type: z.literal('rental'),
  nightlyRateCents: z.number().int().positive(),
  fixedFeeCents: z.number().int().min(0),
  minNights: z.number().int().positive(),
  maxNights: z.number().int().positive(),
  maxGuests: z.number().int().positive(),
  blackoutRanges: z.array(
    z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    })
  )
})

const offeringSchema = z.discriminatedUnion('type', [packageSchema, rentalSchema])

const configuredOfferings: OfferingConfig[] = [
  {
    id: 'package-cancun-spring-break',
    type: 'package',
    slug: 'cancun-spring-break',
    active: true,
    title: 'Cancun Spring Break',
    destination: 'Cancun, Mexico',
    summary: 'Four nights of beach time, boat days, and guided nightlife with a small-group host.',
    description:
      'A high-energy but carefully organized spring break built for friend groups who want the classic Cancun week without piecing together every detail themselves. Days are anchored by the beach and optional excursions; evenings include hosted meetups and vetted nightlife recommendations. The group size stays small enough that travelers can actually meet people instead of disappearing into a crowd.',
    imageKeys: ['/media/packages/cancun-hero.jpg', '/media/packages/cancun-detail.jpg'],
    imageAlts: ['Palm trees, white sand, and turquoise water at a tropical beach', 'Turquoise water wrapping around a dramatic coastal cove'],
    timezone: 'America/Cancun',
    minGuests: 1,
    maxGuests: 8,
    departures: [
      {
        id: 'cancun-2027-03-12',
        startDate: '2027-03-12',
        endDate: '2027-03-16',
        capacity: 32,
        pricePerPersonCents: 89900,
        active: true
      },
      {
        id: 'cancun-2027-03-19',
        startDate: '2027-03-19',
        endDate: '2027-03-23',
        capacity: 28,
        pricePerPersonCents: 94900,
        active: true
      }
    ],
    cancellationPolicy: { mode: 'full_before_cutoff', cutoffDays: 14 },
    highlights: ['4 nights in a vetted beach-zone property', 'Welcome dinner and hosted group meetups', 'Boat-day add-on guidance', 'On-trip host support'],
    inclusions: ['Lodging for four nights', 'Airport transfer coordination', 'Welcome dinner', 'Host-led orientation', 'Pre-trip planning guide']
  },
  {
    id: 'package-iceland-northern-lights',
    type: 'package',
    slug: 'iceland-northern-lights',
    active: true,
    title: 'Iceland Northern Lights',
    destination: 'Reykjavik, Iceland',
    summary: 'A winter-long-weekend adventure with waterfalls, black-sand beaches, hot springs, and aurora chasing.',
    description:
      'A compact winter escape designed for students who want a big trip without a complicated planning lift. The itinerary balances iconic south-coast landscapes with flexible aurora viewing, recovery time in geothermal water, and practical cold-weather guidance. It is active, social, and built around realistic winter conditions rather than an overpacked checklist.',
    imageKeys: ['/media/packages/iceland-hero.jpg', '/media/packages/iceland-detail.jpg'],
    imageAlts: ['Green and violet northern lights over a snowy landscape', 'A starry night sky over snow-covered mountains'],
    timezone: 'Atlantic/Reykjavik',
    minGuests: 1,
    maxGuests: 6,
    departures: [
      {
        id: 'iceland-2027-02-04',
        startDate: '2027-02-04',
        endDate: '2027-02-08',
        capacity: 18,
        pricePerPersonCents: 129900,
        active: true
      }
    ],
    cancellationPolicy: { mode: 'non_refundable' },
    highlights: ['South-coast waterfall day', 'Aurora forecast monitoring', 'Geothermal lagoon visit', 'Small-group winter pacing'],
    inclusions: ['Four nights of lodging', 'Ground transportation for included activities', 'South-coast day tour', 'Lagoon admission', 'Trip host support']
  },
  {
    id: 'rental-gulf-shores-beach-house',
    type: 'rental',
    slug: 'gulf-shores-beach-house',
    active: true,
    title: 'Gulf Shores Beach House',
    destination: 'Gulf Shores, Alabama',
    summary: 'A bright, group-friendly beach house with quick sand access and space for a full crew.',
    description:
      'A relaxed coastal base for friend groups that want their own space instead of a hotel corridor. The house is set up for easy beach days, shared meals, and low-friction check-in, with transparent nightly pricing and simple house rules. It works equally well for a long weekend or a full week away.',
    imageKeys: ['/media/rentals/beach-house-hero.jpg', '/media/rentals/beach-house-detail.jpg'],
    imageAlts: ['A bright group-friendly beach house with a pool and palm trees', 'A modern open-plan vacation home interior'],
    timezone: 'America/Chicago',
    nightlyRateCents: 28500,
    fixedFeeCents: 15000,
    minNights: 3,
    maxNights: 14,
    maxGuests: 8,
    blackoutRanges: [{ startDate: '2027-01-01', endDate: '2027-01-15' }],
    cancellationPolicy: { mode: 'full_before_cutoff', cutoffDays: 10 },
    highlights: ['Steps-to-sand location', 'Sleeps up to eight guests', 'Full kitchen and outdoor gathering space', 'Self check-in'],
    inclusions: ['Exclusive use of the home', 'Linens and bath towels', 'Starter kitchen supplies', 'Beach chairs', 'Local recommendations']
  },
  {
    id: 'rental-breckenridge-alpine-loft',
    type: 'rental',
    slug: 'breckenridge-alpine-loft',
    active: true,
    title: 'Breckenridge Alpine Loft',
    destination: 'Breckenridge, Colorado',
    summary: 'A cozy mountain loft close to lifts, coffee, and winter-night plans.',
    description:
      'A simple, comfortable mountain stay for ski weekends and snow-season escapes. The loft keeps logistics easy: close access to town, enough room for a small group, and a straightforward nightly rate. It is ideal for travelers who care more about time outside and a reliable home base than unnecessary resort extras.',
    imageKeys: ['/media/rentals/alpine-loft-hero.jpg', '/media/rentals/alpine-loft-detail.jpg'],
    imageAlts: ['A warm cabin glowing beside snowy trees and a still alpine lake', 'A bright modern loft living room with leather seating'],
    timezone: 'America/Denver',
    nightlyRateCents: 24000,
    fixedFeeCents: 12500,
    minNights: 2,
    maxNights: 10,
    maxGuests: 6,
    blackoutRanges: [
      { startDate: '2026-12-24', endDate: '2027-01-03' },
      { startDate: '2027-02-12', endDate: '2027-02-16' }
    ],
    cancellationPolicy: { mode: 'full_before_cutoff', cutoffDays: 7 },
    highlights: ['Close to lifts and Main Street', 'Sleeps up to six guests', 'Gear-friendly entry storage', 'Reliable work-from-the-loft Wi-Fi'],
    inclusions: ['Exclusive use of the loft', 'Linens and towels', 'Coffee and pantry basics', 'Parking information', 'Local dining guide']
  }
]

function assertValidDate(value: string, context: string) {
  const parsed = DateTime.fromISO(value, { zone: 'utc' })
  if (!parsed.isValid) throw new Error(`Invalid ISO date for ${context}: ${value}`)
}

function validateOfferings(input: OfferingConfig[]) {
  const parsed = z.array(offeringSchema).parse(input)
  const ids = new Set<string>()
  const slugs = new Set<string>()

  for (const offering of parsed) {
    if (ids.has(offering.id)) throw new Error(`Duplicate offering id: ${offering.id}`)
    if (slugs.has(offering.slug)) throw new Error(`Duplicate offering slug: ${offering.slug}`)
    ids.add(offering.id)
    slugs.add(offering.slug)

    if (!DateTime.now().setZone(offering.timezone).isValid) {
      throw new Error(`Invalid IANA timezone for ${offering.id}: ${offering.timezone}`)
    }
    if (offering.imageKeys.length !== offering.imageAlts.length) {
      throw new Error(`imageKeys and imageAlts length mismatch for ${offering.id}`)
    }
    for (const imageKey of offering.imageKeys) {
      const assetPath = path.join(process.cwd(), 'public', imageKey.replace(/^\//, ''))
      if (!fs.existsSync(assetPath)) throw new Error(`Missing configured asset ${imageKey} for ${offering.id}`)
    }

    if (offering.type === 'package') {
      if (offering.minGuests > offering.maxGuests) throw new Error(`Guest bounds invalid for ${offering.id}`)
      const departureIds = new Set<string>()
      for (const departure of offering.departures) {
        if (departureIds.has(departure.id)) throw new Error(`Duplicate departure id ${departure.id} for ${offering.id}`)
        departureIds.add(departure.id)
        assertValidDate(departure.startDate, `${offering.id}.${departure.id}.startDate`)
        assertValidDate(departure.endDate, `${offering.id}.${departure.id}.endDate`)
        if (departure.endDate <= departure.startDate) throw new Error(`Departure end date must be after start date for ${departure.id}`)
      }
    } else {
      if (offering.minNights > offering.maxNights) throw new Error(`Night bounds invalid for ${offering.id}`)
      for (const range of offering.blackoutRanges) {
        assertValidDate(range.startDate, `${offering.id}.blackout.startDate`)
        assertValidDate(range.endDate, `${offering.id}.blackout.endDate`)
        if (range.endDate <= range.startDate) throw new Error(`Blackout end date must be after start date for ${offering.id}`)
      }
    }
  }

  return parsed as OfferingConfig[]
}

export const offerings = validateOfferings(configuredOfferings)

export function activeOfferings() {
  return offerings.filter((offering) => offering.active)
}

export function packageOfferings(): PackageOfferingConfig[] {
  return activeOfferings().filter((offering): offering is PackageOfferingConfig => offering.type === 'package')
}

export function rentalOfferings(): RentalOfferingConfig[] {
  return activeOfferings().filter((offering): offering is RentalOfferingConfig => offering.type === 'rental')
}

export function getOfferingById(id: string) {
  return activeOfferings().find((offering) => offering.id === id) ?? null
}

export function getPackageBySlug(slug: string) {
  return packageOfferings().find((offering) => offering.slug === slug) ?? null
}

export function getRentalBySlug(slug: string) {
  return rentalOfferings().find((offering) => offering.slug === slug) ?? null
}

export function toPublicOffering(offering: OfferingConfig): PublicOfferingConfig {
  return structuredClone(offering) as PublicOfferingConfig
}

export function publicOfferings() {
  return activeOfferings().map(toPublicOffering)
}

export function cancellationPolicySummary(policy: OfferingConfig['cancellationPolicy']) {
  if (policy.mode === 'non_refundable') return 'This booking is non-refundable after payment.'
  return `Full refund when cancelled at least ${policy.cutoffDays} days before the trip start date.`
}
