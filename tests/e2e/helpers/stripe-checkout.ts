import { expect, type Page } from '@playwright/test'

async function fillIfVisible(page: Page, selector: string, value: string) {
  const field = page.locator(selector).first()
  if (await field.isVisible({ timeout: 1500 }).catch(() => false)) await field.fill(value)
}

export async function completeHostedStripeCheckout(page: Page) {
  await expect(page).toHaveURL(/checkout\.stripe\.com/, { timeout: 20_000 })

  await fillIfVisible(page, 'input[autocomplete="shipping name"], input[name="shippingName"]', 'E2E Test Customer')
  await fillIfVisible(page, 'input[autocomplete="shipping address-line1"], input[name="shippingAddressLine1"]', '100 Test Street')
  await fillIfVisible(page, 'input[autocomplete="shipping address-level2"], input[name="shippingAddressCity"]', 'Austin')
  await fillIfVisible(page, 'input[autocomplete="shipping address-level1"], input[name="shippingAddressState"]', 'TX')
  await fillIfVisible(page, 'input[autocomplete="shipping postal-code"], input[name="shippingPostalCode"]', '78701')

  const cardNumberFrame = page.frameLocator('iframe[title="Secure card number input frame"]')
  const expiryFrame = page.frameLocator('iframe[title="Secure expiration date input frame"]')
  const cvcFrame = page.frameLocator('iframe[title="Secure CVC input frame"]')
  await cardNumberFrame.locator('[name="cardnumber"], [autocomplete="cc-number"], input').fill('4242424242424242', { timeout: 20_000 })
  await expiryFrame.locator('[name="exp-date"], [autocomplete="cc-exp"], input').fill(`12/${String((new Date().getFullYear() + 5) % 100).padStart(2, '0')}`)
  await cvcFrame.locator('[name="cvc"], [autocomplete="cc-csc"], input').fill('123')

  await fillIfVisible(page, 'input[name="name"], input[autocomplete="cc-name"]', 'E2E Test Cardholder')
  await fillIfVisible(page, 'input[name="postal"], input[autocomplete="postal-code"], input[placeholder*="ZIP"], input[placeholder*="Postal"]', '78701')
  await page.getByRole('button', { name: /^pay\b|complete order|subscribe/i }).last().click()
}
