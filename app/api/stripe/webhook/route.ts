import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/server/db/client'
import { auditEvents } from '@/lib/server/db/schema'
import { recordAuditEvent } from '@/lib/server/services/audit'
import { readBoundedRequestText, ServiceError } from '@/lib/server/services/http'
import { processStoreStripeEvent } from '@/lib/server/services/store-stripe-webhook'
import { getStripe } from '@/lib/server/services/stripe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('stripe_webhook_secret_missing')
    return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 500 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ error: 'Missing Stripe signature.' }, { status: 400 })

  let payload
  try {
    payload = await readBoundedRequestText(request, 1024 * 1024)
  } catch (error) {
    if (error instanceof ServiceError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
  let event
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, webhookSecret)
  } catch (error) {
    console.error('stripe_webhook_signature_failed', { errorType: error instanceof Error ? error.name : 'unknown' })
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 })
  }

  try {
    const result = await processStoreStripeEvent(event)
    return NextResponse.json({ received: true, duplicate: result.duplicate })
  } catch (error) {
    const errorType = error instanceof Error ? error.name : 'unknown'
    console.error('stripe_webhook_processing_failed', {
      stripeEventId: event.id,
      eventType: event.type,
      errorType
    })

    try {
      const priorFailures = await getDb()
        .select({ count: sql<number>`count(*)::int`.mapWith(Number) })
        .from(auditEvents)
        .where(sql`${auditEvents.eventType} = 'stripe_webhook_processing_failed' and ${auditEvents.metadata}->>'stripeEventId' = ${event.id}`)
      await recordAuditEvent(getDb(), {
        eventType: 'stripe_webhook_processing_failed',
        metadata: { stripeEventId: event.id, stripeEventType: event.type, errorType }
      })
      if ((priorFailures[0]?.count ?? 0) > 0) {
        const { sendStaffAlert } = await import('@/lib/server/services/email')
        await sendStaffAlert('Stripe webhook repeatedly failing', `Event ${event.id} (${event.type}) has failed processing more than once. Inspect deployment logs and Stripe retry history.`)
      }
    } catch (alertError) {
      console.error('stripe_webhook_failure_alert_failed', {
        stripeEventId: event.id,
        errorType: alertError instanceof Error ? alertError.name : 'unknown'
      })
    }
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 })
  }
}
