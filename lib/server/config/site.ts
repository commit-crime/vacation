import 'server-only'

export const siteConfig = {
  name: 'Golden Hour Travel Co.',
  shortName: 'Golden Hour',
  tagline: 'Small-group trips and stay-ready rentals for students who want more than a basic break.',
  description:
    'Curated college travel packages, simple vacation rentals, and custom trip planning with transparent pricing and secure checkout.',
  supportEmail: 'hello@goldenhourtravel.co',
  supportPhone: '+1 (555) 013-2027',
  addressLine: 'Serving student travelers across the United States',
  socialProof: [
    { quote: 'The easiest group trip we have ever planned. Everything was clear before we paid.', name: 'Maya R.', detail: 'University of Texas' },
    { quote: 'The house matched the listing, check-in was simple, and the total price was upfront.', name: 'Evan T.', detail: 'Florida State University' },
    { quote: 'It felt organized without feeling like a cookie-cutter tour.', name: 'Priya S.', detail: 'University of Michigan' }
  ]
} as const

export function getAppUrl() {
  return (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')
}

export function getStaffNotificationEmails() {
  return (process.env.STAFF_NOTIFICATION_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}
