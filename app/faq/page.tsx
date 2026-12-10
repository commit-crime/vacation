import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { cn } from '@/lib/shared/utils/cn'

export const metadata: Metadata = {
  title: 'FAQ and booking policies',
  description: 'Learn how Golden Hour Travel Co. booking, payment, availability, cancellations, refunds, and custom-trip inquiries work.',
  alternates: { canonical: '/faq' }
}

const sections = [
  {
    title: 'How booking works',
    items: [
      {
        question: 'Do I need an account?',
        answer: 'No. There is no signup or login. Choose an available package or rental, enter the lead traveler contact details, acknowledge the cancellation policy, and pay through Stripe-hosted checkout.'
      },
      {
        question: 'When is my booking confirmed?',
        answer: 'Your booking is confirmed only after Stripe verifies successful payment and sends a secure webhook to the application. Simply reaching the success page is not used as proof of payment.'
      },
      {
        question: 'Why might dates or capacity change while I am checking out?',
        answer: 'Inventory is temporarily held while Stripe Checkout is in progress. Availability is checked again server-side before the hold is created, and expired unpaid holds stop blocking inventory automatically.'
      }
    ]
  },
  {
    title: 'Payments and pricing',
    items: [
      {
        question: 'What payment methods are accepted?',
        answer: 'Checkout uses immediate card-based payment methods, including supported card wallets where Stripe makes them available. Delayed payment methods, bank transfers, payment plans, deposits, coupons, and saved cards are not part of this version.'
      },
      {
        question: 'How are package prices calculated?',
        answer: 'Packages use a fixed per-person price for the selected departure. The server calculates the total as the per-person amount multiplied by the traveler count. Browser-submitted prices are never trusted.'
      },
      {
        question: 'How are rental prices calculated?',
        answer: 'Rentals use a flat nightly rate multiplied by the number of nights, plus any fixed cleaning or booking fee shown for that rental. There is no seasonal, weekend, demand-based, tax, or occupancy-based pricing in this version.'
      }
    ]
  },
  {
    title: 'Cancellation and refunds',
    items: [
      {
        question: 'Where is my cancellation link?',
        answer: 'Your confirmation email includes a secure cancellation link. Keep that email because the link is unique to your reservation. The secret portion is placed in the URL fragment and is not stored in plaintext by the application database.'
      },
      {
        question: 'Can every booking be refunded?',
        answer: 'Refund eligibility depends on the cancellation policy snapshot attached to your booking at purchase time. Some offerings are fully refundable before a cutoff, while others are non-refundable. The outcome is displayed before you confirm cancellation.'
      },
      {
        question: 'What happens after I cancel?',
        answer: 'The reservation stops blocking inventory immediately. If a refund is due, the application initiates it through Stripe and sends customer and staff outcome emails. Refund failures are placed in an explicit staff-review state.'
      }
    ]
  },
  {
    title: 'Custom trips',
    items: [
      {
        question: 'Can I buy a custom trip instantly?',
        answer: 'No. Custom trips are inquiry-only because they do not have predetermined pricing or itineraries. Submit the custom-trip form and the team will reply by email.'
      },
      {
        question: 'What should I include in an inquiry?',
        answer: 'Include destination interests, approximate dates, group size, budget range, and the kind of experience you want. Practical details lead to a better first response.'
      }
    ]
  }
]

export default function FaqPage() {
  return (
    <main id="main-content" className="texture-grain bg-shell">
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <MotionReveal className="grid gap-6 border-b border-ink/16 pb-9 lg:grid-cols-[1fr_0.42fr] lg:items-end">
          <div>
            <p className="editorial-label text-coral">FAQ and policies</p>
            <h1 className="mt-4 font-display text-6xl leading-[0.82] tracking-[-0.055em] text-ink sm:text-7xl">Clear answers before you commit.</h1>
          </div>
          <p className="max-w-md text-sm leading-7 text-ink/66">Transparent booking, pricing, payment, cancellation, and custom-trip expectations for this MVP.</p>
        </MotionReveal>
        <div className="mt-4 divide-y divide-ink/16">
          {sections.map((section, sectionIndex) => (
            <section key={section.title} aria-labelledby={section.title.replaceAll(' ', '-').toLowerCase()} className="grid gap-6 py-10 lg:grid-cols-[0.36fr_0.64fr]">
              <div>
                <p className="font-display text-5xl italic leading-none text-coral/28">0{sectionIndex + 1}</p>
                <h2 id={section.title.replaceAll(' ', '-').toLowerCase()} className="mt-3 font-display text-4xl leading-none tracking-[-0.035em] text-ink">{section.title}</h2>
              </div>
              <div className="divide-y divide-ink/14 border-y border-ink/14">
                {section.items.map((item) => (
                  <details key={item.question} className="group px-1 py-5 first:pt-5 last:pb-5">
                    <summary className="cursor-pointer list-none font-extrabold text-ink marker:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-coral">
                      <span className="inline-flex w-full items-center justify-between gap-4">{item.question}<span aria-hidden className="font-display text-4xl font-normal leading-none text-coral transition group-open:rotate-45">+</span></span>
                    </summary>
                    <p className="mt-3 max-w-3xl leading-7 text-ink/70">{item.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="contour-lines mt-10 bg-pine p-7 text-shell sm:p-10">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="editorial-label text-sun">Still deciding?</p>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em]">Browse first. Ask when it helps.</h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-shell/70">Browse fixed offerings or send a custom-trip inquiry. Support contact details are in the footer.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/packages" className={cn(buttonVariants({ variant: 'primary' }))}>View packages</Link>
              <Link href="/custom-trip" className={cn(buttonVariants({ variant: 'outline' }), 'border-shell/35 text-shell hover:bg-shell hover:text-pine')}>Ask about a custom trip</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
