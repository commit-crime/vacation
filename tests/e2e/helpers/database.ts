import { createHash, randomUUID } from 'node:crypto'
import { Pool } from 'pg'

let pool: Pool | null = null

export function e2eDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL)
}

export async function closeE2eDatabase() {
  if (!pool) return
  await pool.end()
  pool = null
}

function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for critical E2E tests')
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
  return pool
}

export type E2eOrderRow = {
  id: string
  payment_status: string
  fulfillment_status: string
  stripe_checkout_session_id: string | null
}

export async function findOrderByEmail(email: string): Promise<E2eOrderRow | null> {
  const result = await getPool().query<E2eOrderRow>(
    'select id, payment_status, fulfillment_status, stripe_checkout_session_id from orders where customer_email = $1 order by created_at desc limit 1',
    [email.toLowerCase()]
  )
  return result.rows[0] ?? null
}

export async function waitForOrderPaymentStatus(email: string, statuses: string[], timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const order = await findOrderByEmail(email)
    if (order && statuses.includes(order.payment_status)) return order
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`Timed out waiting for ${email} order to reach ${statuses.join('/')}`)
}

export async function insertGuestOrderForEmail(email: string, productName = 'E2E Guest Order Product') {
  const orderId = randomUUID()
  const orderNumber = `GH-E2E-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`
  await getPool().query(
    `insert into orders (
      id, order_number, customer_name, customer_email, payment_status, fulfillment_status,
      subtotal_cents, shipping_cents, total_cents, currency, checkout_payload_hash, idempotency_key, paid_at
    ) values ($1,$2,'E2E Guest',$3,'paid','unfulfilled',2500,0,2500,'usd',$4,$5,now())`,
    [orderId, orderNumber, email.toLowerCase(), `hash-${orderId}`, randomUUID()]
  )
  await getPool().query(
    `insert into order_items (order_id, product_id, product_name, product_slug, image_path, unit_price_cents, quantity, line_total_cents)
     values ($1,null,$2,'e2e-guest-order-product','/media/products/camp-mug.svg',2500,1,2500)`,
    [orderId, productName]
  )
  return { orderId, orderNumber, productName }
}

export async function insertEmailVerificationTokenForEmail(email: string, token: string) {
  const user = await getPool().query<{ id: string }>('select id from users where email = $1 limit 1', [email.toLowerCase()])
  const userId = user.rows[0]?.id
  if (!userId) throw new Error(`No user exists for ${email}`)
  const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex')
  await getPool().query(
    'insert into email_verification_tokens (user_id, token_hash, expires_at) values ($1,$2,now() + interval \'1 hour\')',
    [userId, tokenHash]
  )
}

export async function ensureProductInventory(slug: string, inventoryCount: number) {
  await getPool().query('update products set inventory_count = greatest(inventory_count, $2), active = true where slug = $1', [slug, inventoryCount])
}

export async function clearRateLimitWindows() {
  await getPool().query('delete from rate_limit_windows')
}
