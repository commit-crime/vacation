import { expect, test, type Page } from '@playwright/test'
import { decryptCancellationTokenForTest, e2eDatabaseConfigured, insertBlockingReservation, waitForReservationStatus } from './helpers/database'
import { completeHostedStripeCheckout } from './helpers/stripe-checkout'

const databaseReady = e2eDatabaseConfigured()
const stripeReady = databaseReady && process.env.E2E_STRIPE_TEST_MODE === 'true'

function runOnceInChromium() {
  test.skip(test.info().project.name !== 'chromium', 'Critical payment/mutation scenarios run once in the desktop Chromium project')
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}@example.com`
}

async function fillCustomerAndSubmit(page: Page, email: string) {
  await page.getByLabel('Lead traveler name').fill('Jordan Smith')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByText(/I understand and accept the cancellation policy/i).click()
  const submit = page.getByRole('button', { name: /Continue to secure checkout/i })
  await expect(submit).toBeEnabled({ timeout: 15_000 })
  await submit.click()
}

async function bookPackage(page: Page) {
  const email = uniqueEmail('e2e-package')
  await page.goto('/packages/cancun-spring-break')
  await fillCustomerAndSubmit(page, email)
  await completeHostedStripeCheckout(page)
  await expect(page).toHaveURL(/\/booking\/success/, { timeout: 45_000 })
  const reservation = await waitForReservationStatus(email, ['confirmed'])
  return { email, reservation }
}

async function bookRental(page: Page) {
  const email = uniqueEmail('e2e-rental')
  const startOffset = 30 + Math.floor(Math.random() * 240)
  const start = new Date(Date.UTC(2028, 0, 1 + startOffset))
  const end = new Date(Date.UTC(2028, 0, 4 + startOffset))
  const startDate = start.toISOString().slice(0, 10)
  const endDate = end.toISOString().slice(0, 10)
  await page.goto('/rentals/gulf-shores-beach-house')
  await page.getByLabel('Check-in').fill(startDate)
  await page.getByLabel('Check-out').fill(endDate)
  await fillCustomerAndSubmit(page, email)
  await completeHostedStripeCheckout(page)
  await expect(page).toHaveURL(/\/booking\/success/, { timeout: 45_000 })
  const reservation = await waitForReservationStatus(email, ['confirmed'])
  return { email, reservation, startDate, endDate }
}

test.describe('critical acceptance flows requiring production-like services', () => {
  test.skip(!databaseReady, 'Requires DATABASE_URL for a migrated disposable test database')

  test('custom-trip inquiry submits successfully', async ({ page }) => {
    runOnceInChromium()
    await page.goto('/custom-trip')
    await page.getByLabel('Name').fill('Jordan Smith')
    await page.getByLabel('Email').fill(uniqueEmail('e2e-inquiry'))
    await page.getByLabel('Destination interests').fill('Costa Rica or Dominican Republic')
    await page.getByLabel('Approximate dates').fill('March 2027')
    await page.getByLabel('Group size').fill('8')
    await page.getByLabel('Budget range').fill('$800-$1,200 per person')
    await page.getByLabel('What should this trip feel like?').fill('Beach activities and nightlife.')
    await page.getByRole('button', { name: /Send custom-trip inquiry/i }).click()
    await expect(page.getByText('Inquiry received')).toBeVisible()
  })

  test('sold-out package capacity is surfaced before checkout', async ({ page }) => {
    await insertBlockingReservation({
      offeringId: 'package-cancun-spring-break',
      offeringTitle: 'Cancun Spring Break',
      destination: 'Cancun, Mexico',
      offeringType: 'package',
      departureId: 'cancun-2027-03-12',
      startDate: '2027-03-12',
      endDate: '2027-03-16',
      guestCount: 32,
      amountTotalCents: 89900,
      timezone: 'America/Cancun'
    })
    await page.goto('/packages/cancun-spring-break')
    await expect(page.getByText(/not enough remaining capacity/i)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeDisabled()
  })

  test('overlapping rental booking is rejected before checkout', async ({ page }) => {
    await insertBlockingReservation({
      offeringId: 'rental-gulf-shores-beach-house',
      offeringTitle: 'Gulf Shores Beach House',
      destination: 'Gulf Shores, Alabama',
      offeringType: 'rental',
      startDate: '2028-03-13',
      endDate: '2028-03-16',
      guestCount: 4,
      amountTotalCents: 100500,
      timezone: 'America/Chicago'
    })
    await page.goto('/rentals/gulf-shores-beach-house')
    await page.getByLabel('Check-in').fill('2028-03-14')
    await page.getByLabel('Check-out').fill('2028-03-17')
    await expect(page.getByText(/overlap an existing reservation/i)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeDisabled()
  })

  test('invalid cancellation token is rejected without exposing reservation details', async ({ page }) => {
    await page.goto('/cancel/00000000-0000-4000-8000-000000000000#invalid-token-invalid-token-invalid')
    await expect(page.getByText(/invalid or no longer available/i)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Cancun Spring Break')).toBeHidden()
  })

  test('customer books a fixed package successfully using Stripe test payment', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode keys and local webhook forwarding')
    runOnceInChromium()
    test.setTimeout(120_000)
    const { reservation } = await bookPackage(page)
    expect(reservation.status).toBe('confirmed')
    await expect(page.getByText(/confirmed|processing payment/i)).toBeVisible()
  })

  test('customer books a rental successfully using Stripe test payment', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode keys and local webhook forwarding')
    runOnceInChromium()
    test.setTimeout(120_000)
    const { reservation } = await bookRental(page)
    expect(reservation.status).toBe('confirmed')
  })

  test('customer cancels a confirmed refundable booking through the secure fragment link', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode keys and local webhook forwarding')
    runOnceInChromium()
    test.setTimeout(150_000)
    const { email, reservation } = await bookPackage(page)
    if (!reservation.cancellation_token_ciphertext) throw new Error('Confirmed reservation did not store encrypted cancellation token')
    const token = decryptCancellationTokenForTest(reservation.cancellation_token_ciphertext)
    await page.goto(`/cancel/${reservation.id}#${token}`)
    await expect(page.getByRole('heading', { name: /Review before you cancel/i })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/eligible for a full refund/i)).toBeVisible()
    await page.getByRole('button', { name: /Confirm cancellation/i }).click()
    await expect(page.getByRole('heading', { name: /Cancellation processed/i })).toBeVisible({ timeout: 20_000 })
    await waitForReservationStatus(email, ['cancelled_refunded'], 30_000)
  })
})
