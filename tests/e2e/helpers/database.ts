import { createDecipheriv, randomUUID } from 'node:crypto'
import { Pool } from 'pg'

let pool: Pool | null = null

export function e2eDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL) || process.env.E2E_DATABASE_READY === 'true'
}

function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for critical E2E tests')
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
  return pool
}

export type E2eReservationRow = {
  id: string
  status: string
  cancellation_token_ciphertext: string | null
  stripe_checkout_session_id: string | null
}

export async function findReservationByEmail(email: string): Promise<E2eReservationRow | null> {
  const result = await getPool().query<E2eReservationRow>(
    'select id, status, cancellation_token_ciphertext, stripe_checkout_session_id from reservations where customer_email = $1 order by created_at desc limit 1',
    [email.toLowerCase()]
  )
  return result.rows[0] ?? null
}

export async function waitForReservationStatus(email: string, statuses: string[], timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const reservation = await findReservationByEmail(email)
    if (reservation && statuses.includes(reservation.status)) return reservation
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`Timed out waiting for ${email} reservation to reach ${statuses.join('/')}`)
}

export async function insertBlockingReservation(input: {
  offeringId: string
  offeringTitle: string
  destination: string
  offeringType: 'package' | 'rental'
  departureId?: string | null
  startDate: string
  endDate: string
  guestCount: number
  amountTotalCents: number
  timezone: string
}) {
  const id = randomUUID()
  await getPool().query(
    `insert into reservations (
      offering_id, offering_title, destination, offering_type, departure_id, start_date, end_date, guest_count,
      status, customer_name, customer_email, amount_total_cents, price_snapshot, amount_refunded_cents, currency,
      cancellation_policy_snapshot, timezone, idempotency_key, confirmed_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,'confirmed','E2E blocking fixture',$9,$10,$11::jsonb,0,'usd',$12::jsonb,$13,$14,now())`,
    [
      input.offeringId,
      input.offeringTitle,
      input.destination,
      input.offeringType,
      input.departureId ?? null,
      input.startDate,
      input.endDate,
      input.guestCount,
      `e2e-block-${id}@example.com`,
      input.amountTotalCents,
      JSON.stringify({ currency: 'usd', unitAmountCents: input.amountTotalCents, quantity: 1, fixedFeeCents: 0, subtotalCents: input.amountTotalCents, totalCents: input.amountTotalCents, label: 'E2E fixture' }),
      JSON.stringify({ mode: 'non_refundable' }),
      input.timezone,
      randomUUID()
    ]
  )
  return id
}

export function decryptCancellationTokenForTest(payload: string) {
  const configured = process.env.TOKEN_ENCRYPTION_KEY
  if (!configured) throw new Error('TOKEN_ENCRYPTION_KEY is required to decrypt test cancellation tokens')
  const [version, ivValue, tagValue, ciphertextValue] = payload.split('.')
  if (version !== 'v1' || !ivValue || !tagValue || !ciphertextValue) throw new Error('Unexpected cancellation token ciphertext format')
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(configured, 'base64'), Buffer.from(ivValue, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertextValue, 'base64url')), decipher.final()]).toString('utf8')
}
