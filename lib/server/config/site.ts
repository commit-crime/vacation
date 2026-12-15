import 'server-only'

export const siteConfig = {
  name: 'Golden Hour Goods',
  shortName: 'Golden Hour',
  tagline: 'Useful goods, small-batch favorites, and everyday upgrades shipped across the United States.',
  description:
    'Shop a carefully edited catalog of useful goods with transparent pricing, secure Stripe checkout, guest ordering, and optional customer accounts.',
  supportEmail: 'hello@goldenhourgoods.co',
  supportPhone: '+1 (555) 013-2027',
  addressLine: 'Shipping across the United States',
  socialProof: [
    { quote: 'The quality was better than expected and checkout took less than a minute.', name: 'Maya R.', detail: 'Repeat customer' },
    { quote: 'Clear pricing, fast confirmation, and no surprise fees.', name: 'Evan T.', detail: 'Verified order' },
    { quote: 'A small catalog that feels genuinely considered instead of endless.', name: 'Priya S.', detail: 'Verified order' }
  ]
} as const

export function getAppUrl() {
  const configured = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const parsed = new URL(configured)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('APP_URL must be an HTTP or HTTPS URL')
  const localHostname = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]'
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:' && !localHostname) throw new Error('APP_URL must use HTTPS in production')
  return configured
}

export function getAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
}

export function getStaffNotificationEmails() {
  return (process.env.STAFF_NOTIFICATION_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}
