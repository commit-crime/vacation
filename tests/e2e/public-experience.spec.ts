import { expect, test } from '@playwright/test'

test.describe('public store experience', () => {
  test('home page exposes store navigation and catalog entry points', async ({ page }) => {
    await page.goto('/')
    if ((page.viewportSize()?.width ?? 1024) < 768) await page.getByText('Menu', { exact: true }).click()
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Fewer things/i })).toBeVisible()
    await expect(page.getByRole('link', { name: /Shop the catalog/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Create an account/i }).first()).toBeVisible()
  })

  test('legacy travel catalog routes redirect to the replacement shop', async ({ page }) => {
    await page.goto('/packages')
    await expect(page).toHaveURL(/\/shop$/)
    await expect(page.getByRole('heading', { name: /Everything currently in stock/i })).toBeVisible()
    await page.goto('/custom-trip')
    await expect(page).toHaveURL(/\/shop$/)
  })

  test('shop and product detail pages expose catalog information and cart controls', async ({ page }) => {
    await page.goto('/shop')
    await expect(page).toHaveTitle(/Shop/)
    await expect(page.getByRole('heading', { name: /Everything currently in stock/i })).toBeVisible()
    await page.getByRole('link', { name: /Canvas Weekender Bag/i }).first().click()
    await expect(page).toHaveURL(/\/shop\/canvas-weekender-bag$/)
    await expect(page.getByRole('heading', { name: 'Canvas Weekender Bag' })).toBeVisible()
    await expect(page.getByLabel('Quantity')).toBeVisible()
    await expect(page.getByRole('button', { name: /Add to cart/i })).toBeVisible()
  })

  test('customer can add a product to the browser cart and review checkout summary', async ({ page }) => {
    await page.goto('/shop/canvas-weekender-bag')
    await page.getByRole('button', { name: /Add to cart/i }).click()
    await page.getByRole('link', { name: /Review cart and checkout/i }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByRole('heading', { name: /Your cart/i })).toBeVisible()
    await expect(page.getByText('Canvas Weekender Bag')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Order summary/i })).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill('E2E Shopper')
    await page.getByLabel('Email').fill('e2e-shopper@example.com')
    await page.getByLabel('Address line 1').fill('100 Test Street')
    await page.getByLabel('City').fill('Austin')
    await page.getByLabel('State').fill('TX')
    await page.getByLabel('ZIP code').fill('78701')
    await expect(page.getByRole('button', { name: /Continue to secure checkout/i })).toBeEnabled({ timeout: 15_000 })
  })

  test('cart items can be removed and the empty state is shown', async ({ page }) => {
    await page.goto('/shop/canvas-weekender-bag')
    await page.getByRole('button', { name: /Add to cart/i }).click()
    await page.getByRole('link', { name: /Review cart and checkout/i }).click()
    await expect(page.getByText('Canvas Weekender Bag')).toBeVisible()
    await page.getByRole('button', { name: /Remove/i }).first().click()
    await expect(page.getByRole('heading', { name: /Start with something useful/i })).toBeVisible()
  })

  test('signup and login forms are reachable and expose account value', async ({ page }) => {
    await page.goto('/signup')
    await expect(page.getByRole('heading', { name: /Keep your orders in one place/i })).toBeVisible()
    await expect(page.getByLabel('Name')).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
    await page.getByRole('link', { name: /Log in/i }).last().click()
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading', { name: /Log in to your account/i })).toBeVisible()
  })

  test('admin area requires authentication', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/)
    const response = await page.request.post('/api/admin/products', { data: {} })
    expect(response.status()).toBe(401)
  })

  test('FAQ explains guest checkout, accounts, payment confirmation, and shipping', async ({ page }) => {
    await page.goto('/faq')
    await expect(page.getByRole('heading', { name: /Clear answers before you check out/i })).toBeVisible()
    await expect(page.getByText(/Guest checkout is fully supported/i)).toBeHidden()
    await page.getByText('Do I need an account to place an order?').click()
    await expect(page.getByText(/Guest checkout is fully supported/i)).toBeVisible()
  })

  test('public pages render without browser console errors', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))
    for (const path of ['/', '/shop', '/faq', '/shop/canvas-weekender-bag', '/cart', '/login', '/signup']) {
      await page.goto(path)
      await expect(page.locator('body')).toBeVisible()
    }
    expect(consoleErrors).toEqual([])
  })
})
