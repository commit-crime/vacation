import { expect, test, type Page } from '@playwright/test'
import { clearRateLimitWindows, closeE2eDatabase, e2eDatabaseConfigured, ensureProductInventory, insertEmailVerificationTokenForEmail, insertGuestOrderForEmail, waitForOrderPaymentStatus } from './helpers/database'
import { completeHostedStripeCheckout } from './helpers/stripe-checkout'

const databaseReady = e2eDatabaseConfigured()
const stripeReady = databaseReady && process.env.E2E_STRIPE_TEST_MODE === 'true'

function runOnceInChromium() {
  test.skip(test.info().project.name !== 'chromium', 'Critical payment/mutation scenarios run once in the desktop Chromium project')
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}@example.com`.toLowerCase()
}

async function signup(page: Page, email: string, name = 'E2E Customer') {
  await page.goto('/signup?next=/account')
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('CorrectHorse123')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/account/, { timeout: 20_000 })
}

test.describe('critical ecommerce acceptance flows requiring production-like services', () => {
  test.skip(!databaseReady, 'Requires DATABASE_URL for a migrated disposable test database')

  test.beforeEach(async () => {
    await clearRateLimitWindows()
  })

  test.afterAll(async () => {
    await closeE2eDatabase()
  })

  test('verified customer accounts expose matching guest orders without exposing them beforehand', async ({ page }) => {
    runOnceInChromium()
    const email = uniqueEmail('e2e-verify')
    const guestOrder = await insertGuestOrderForEmail(email)
    await signup(page, email)

    await page.goto('/account/orders')
    await expect(page.getByText(guestOrder.orderNumber)).toBeHidden()

    const token = crypto.randomUUID() + crypto.randomUUID()
    await insertEmailVerificationTokenForEmail(email, token)
    await page.goto(`/verify-email?token=${encodeURIComponent(token)}`)
    await page.getByRole('button', { name: /Verify email address/i }).click()
    await expect(page.getByRole('heading', { name: /Email verified/i })).toBeVisible({ timeout: 15_000 })
    await page.getByRole('link', { name: /View order history/i }).click()
    await expect(page.getByText(guestOrder.orderNumber)).toBeVisible()
    await expect(page.getByText(guestOrder.productName)).toBeVisible()
  })

  test('one customer cannot open another customer’s order detail page', async ({ page }) => {
    runOnceInChromium()
    const victimOrder = await insertGuestOrderForEmail(uniqueEmail('e2e-victim'))
    await signup(page, uniqueEmail('e2e-attacker'))

    await page.goto(`/account/orders/${victimOrder.orderId}`)
    await expect(page.getByRole('heading', { name: /not on the shelf/i })).toBeVisible()
    await expect(page.getByText(victimOrder.orderNumber)).toBeHidden()
  })

  test('guest checkout completes through Stripe test payment and confirms only after webhook processing', async ({ page }) => {
    test.skip(!stripeReady, 'Requires Stripe test mode keys and local webhook forwarding')
    runOnceInChromium()
    test.setTimeout(150_000)
    const email = uniqueEmail('e2e-checkout')
    await ensureProductInventory('canvas-weekender-bag', 5)

    await page.goto('/shop/canvas-weekender-bag')
    await page.getByRole('button', { name: /Add to cart/i }).click()
    await page.getByRole('link', { name: /Review cart and checkout/i }).click()
    await page.getByLabel('Name', { exact: true }).fill('E2E Guest Customer')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Address line 1').fill('100 Test Street')
    await page.getByLabel('City').fill('Austin')
    await page.getByLabel('State').fill('TX')
    await page.getByLabel('ZIP code').fill('78701')
    const checkoutButton = page.getByRole('button', { name: /Continue to secure checkout/i })
    await expect(checkoutButton).toBeEnabled({ timeout: 15_000 })
    await checkoutButton.click()

    await completeHostedStripeCheckout(page)
    await expect(page).toHaveURL(/\/checkout\/success/, { timeout: 60_000 })
    const order = await waitForOrderPaymentStatus(email, ['paid'], 60_000)
    expect(order.payment_status).toBe('paid')
    await expect(page.getByRole('heading', { name: /Thank you/i })).toBeVisible({ timeout: 30_000 })
  })
})
