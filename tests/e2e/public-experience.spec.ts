import { expect, test } from '@playwright/test'

test.describe('public multi-page experience', () => {
  test('home page exposes global navigation and catalog entry points', async ({ page }) => {
    await page.goto('/')
    if ((page.viewportSize()?.width ?? 1024) < 768) await page.getByText('Menu', { exact: true }).click()
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Trips that feel big/i })).toBeVisible()
    await expect(page.getByRole('link', { name: /Explore packages/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Browse rentals/i }).first()).toBeVisible()
  })

  test('package detail page is shareable and contains an embedded booking panel', async ({ page }) => {
    await page.goto('/packages/cancun-spring-break')
    await expect(page).toHaveTitle(/Cancun Spring Break/)
    await expect(page.getByRole('heading', { name: 'Cancun Spring Break' })).toBeVisible()
    await expect(page.getByLabel('Departure', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Lead traveler name')).toBeVisible()
    await expect(page.getByText(/I understand and accept the cancellation policy/i)).toBeVisible()
  })

  test('rental detail page exposes date-range booking controls', async ({ page }) => {
    await page.goto('/rentals/gulf-shores-beach-house')
    await expect(page.getByRole('heading', { name: 'Gulf Shores Beach House' })).toBeVisible()
    await expect(page.getByLabel('Check-in')).toBeVisible()
    await expect(page.getByLabel('Check-out')).toBeVisible()
    await expect(page.getByLabel('Guests')).toBeVisible()
  })

  test('custom-trip validation errors are available without a server submission', async ({ page }) => {
    await page.goto('/custom-trip')
    await page.getByLabel('Name').fill('Jordan')
    await page.getByRole('button', { name: /Send custom-trip inquiry/i }).click()
    await expect(page.getByText('Enter a valid email address.')).toBeVisible()
    await expect(page.getByText('Enter at least 2 characters.').first()).toBeVisible()
  })

  test('booking controls are reachable by keyboard', async ({ page }) => {
    await page.goto('/packages/cancun-spring-break')
    let focused = false
    for (let index = 0; index < 40; index += 1) {
      await page.keyboard.press('Tab')
      focused = await page.getByLabel('Departure', { exact: true }).evaluate((element) => element === document.activeElement)
      if (focused) break
    }
    expect(focused).toBe(true)
  })
  test('public pages render without browser console errors', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))
    for (const path of ['/', '/packages', '/rentals', '/custom-trip', '/faq', '/packages/cancun-spring-break']) {
      await page.goto(path)
      await expect(page.locator('body')).toBeVisible()
    }
    expect(consoleErrors).toEqual([])
  })

})
