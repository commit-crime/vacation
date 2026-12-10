import { expect, test } from '@playwright/test'

const databaseReady = process.env.E2E_DATABASE_READY === 'true'
const stripeReady = process.env.E2E_STRIPE_TEST_MODE === 'true'

test.describe('critical acceptance flows requiring production-like services', () => {
  test.skip(!databaseReady, 'Requires a migrated disposable test database and E2E_DATABASE_READY=true')

  test('custom-trip inquiry submits successfully', async ({ page }) => {
    await page.goto('/custom-trip')
    await page.getByLabel('Name').fill('Jordan Smith')
    await page.getByLabel('Email').fill('jordan@example.com')
    await page.getByLabel('Destination interests').fill('Costa Rica or Dominican Republic')
    await page.getByLabel('Approximate dates').fill('March 2027')
    await page.getByLabel('Group size').fill('8')
    await page.getByLabel('Budget range').fill('$800-$1,200 per person')
    await page.getByLabel('What should this trip feel like?').fill('Beach activities and nightlife.')
    await page.getByRole('button', { name: /Send custom-trip inquiry/i }).click()
    await expect(page.getByText('Inquiry received')).toBeVisible()
  })

  test('sold-out or unavailable inventory is surfaced before checkout', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode and seeded inventory fixtures')
    await page.goto('/packages/cancun-spring-break')
    await expect(page.getByText(/not enough remaining capacity|no longer available/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeDisabled()
  })

  test('overlapping rental booking is rejected before checkout', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode and seeded inventory fixtures')
    await page.goto('/rentals/gulf-shores-beach-house')
    await page.getByLabel('Check-in').fill('2027-03-13')
    await page.getByLabel('Check-out').fill('2027-03-16')
    await expect(page.getByText(/overlap an existing reservation/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeDisabled()
  })

  test('customer can begin package checkout with keyboard-completable controls', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode and webhook forwarding')
    await page.goto('/packages/cancun-spring-break')
    await page.getByLabel('Lead traveler name').fill('Jordan Smith')
    await page.getByLabel('Email').fill('jordan@example.com')
    await page.getByText(/I understand and accept the cancellation policy/i).click()
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeEnabled()
  })

  test('invalid cancellation token is rejected without exposing reservation details', async ({ page }) => {
    test.skip(!databaseReady, 'Requires a disposable database fixture reservation')
    await page.goto('/cancel/00000000-0000-4000-8000-000000000000#invalid-token-invalid-token-invalid')
    await expect(page.getByText(/invalid or no longer available/i)).toBeVisible()
    await expect(page.getByText('Cancun Spring Break')).toBeHidden()
  })
})
