import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { siteConfig } from '@/lib/server/config/site'
import { cn } from '@/lib/shared/utils/cn'

export const metadata: Metadata = {
  title: 'FAQ and store policies',
  description: 'Learn how Golden Hour Goods checkout, shipping, customer accounts, order history, payment security, and support work.',
  alternates: { canonical: '/faq' }
}

const sections = [
  {
    title: 'Shopping and checkout',
    items: [
      {
        question: 'Do I need an account to place an order?',
        answer: 'No. Guest checkout is fully supported. You can also create an account before checkout if you want the order attached to your order history immediately.'
      },
      {
        question: 'When is my order confirmed?',
        answer: 'An order is confirmed only after Stripe verifies successful payment and sends a signed webhook to the store. Reaching the success page alone is not treated as proof of payment.'
      },
      {
        question: 'Can inventory sell out while I am paying?',
        answer: 'Inventory is checked and temporarily allocated when secure checkout starts. If payment is not completed before the checkout expires, the allocation is released automatically.'
      }
    ]
  },
  {
    title: 'Accounts and order history',
    items: [
      {
        question: 'What does an account do?',
        answer: 'An account lets you log in and review your visible orders, including items, totals, payment state, fulfillment state, and shipping details.'
      },
      {
        question: 'Can guest orders appear in my account later?',
        answer: 'Yes, but only after the account email is verified. This prevents someone from exposing another person’s order history merely by knowing their email address.'
      },
      {
        question: 'How are passwords and sessions handled?',
        answer: 'Passwords are hashed server-side and never stored in plaintext. Login sessions use opaque, database-backed tokens in HTTP-only cookies rather than exposing session data to browser JavaScript.'
      }
    ]
  },
  {
    title: 'Payment and security',
    items: [
      {
        question: 'Who handles my card details?',
        answer: `Payment is hosted by Stripe. Card numbers never touch the ${siteConfig.name} application or database.`
      },
      {
        question: 'What payment methods are accepted?',
        answer: 'The current checkout is intentionally narrow and accepts credit or debit cards through Stripe Checkout.'
      },
      {
        question: 'Why does the success page sometimes say confirming?',
        answer: 'The store waits for Stripe’s signed webhook before displaying the order as paid. This normally takes only a few seconds and prevents spoofed success URLs from becoming confirmed orders.'
      }
    ]
  },
  {
    title: 'Shipping, changes, and refunds',
    items: [
      {
        question: 'Where do orders ship?',
        answer: 'The current checkout collects shipping addresses within the United States. Stripe displays the standard delivery estimate before payment.'
      },
      {
        question: 'Can I change or cancel an order?',
        answer: `Contact ${siteConfig.supportEmail} as soon as possible with your order number. Orders that have already been fulfilled may no longer be changeable.`
      },
      {
        question: 'How are refunds handled?',
        answer: 'Refund requests are reviewed and processed through Stripe by store staff. Stripe refund webhooks update the visible order status after processing.'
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
            <p className="editorial-label text-coral">FAQ and store policies</p>
            <h1 className="mt-4 font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-7xl">Clear answers before you check out.</h1>
          </div>
          <p className="max-w-md text-sm leading-7 text-ink/66">How payment, inventory, accounts, shipping, and order support work in this store.</p>
        </MotionReveal>
        <div className="mt-4 divide-y divide-ink/16">
          {sections.map((section, sectionIndex) => (
            <MotionReveal key={section.title} delay={sectionIndex * 0.04}>
            <section aria-labelledby={section.title.replaceAll(' ', '-').toLowerCase()} className="grid gap-6 py-10 lg:grid-cols-[0.36fr_0.64fr]">
              <div>
                <p className="font-display text-5xl italic leading-none text-coral/28">0{sectionIndex + 1}</p>
                <h2 id={section.title.replaceAll(' ', '-').toLowerCase()} className="mt-3 font-display text-4xl leading-none tracking-[-0.035em] text-ink">{section.title}</h2>
              </div>
              <div className="divide-y divide-ink/10 rounded-[1.5rem] border border-ink/10 bg-porcelain/72 px-5 shadow-[0_16px_50px_rgb(16_36_47/0.05)] backdrop-blur">
                {section.items.map((item) => (
                  <details key={item.question} className="group py-5 first:pt-5 last:pb-5">
                    <summary className="cursor-pointer list-none font-extrabold text-ink marker:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-coral">
                      <span className="inline-flex w-full items-center justify-between gap-4">{item.question}<span aria-hidden className="font-display text-4xl font-normal leading-none text-coral transition group-open:rotate-45">+</span></span>
                    </summary>
                    <p className="mt-3 max-w-3xl leading-7 text-ink/70">{item.answer}</p>
                  </details>
                ))}
              </div>
            </section>
            </MotionReveal>
          ))}
        </div>
        <div className="premium-card-dark mt-10 overflow-hidden p-7 text-shell sm:p-10">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="editorial-label text-sun">Ready to browse?</p>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[-0.045em]">A small catalog. A clear checkout.</h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-shell/70">Questions that are not answered here can be sent to {siteConfig.supportEmail}.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/shop" className={cn(buttonVariants({ variant: 'primary' }))}>Shop products</Link>
              <Link href="/signup" className={cn(buttonVariants({ variant: 'inverse' }))}>Create account</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
