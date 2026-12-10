import { NextResponse } from 'next/server'
import { processStripeEvent } from '@/lib/server/services/stripe-webhook'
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

  const payload = await request.text()
  let event
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, webhookSecret)
  } catch (error) {
    console.error('stripe_webhook_signature_failed', { errorType: error instanceof Error ? error.name : 'unknown' })
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 })
  }

  try {
    const result = await processStripeEvent(event)
    return NextResponse.json({ received: true, duplicate: result.duplicate })
  } catch (error) {
    console.error('stripe_webhook_processing_failed', {
      stripeEventId: event.id,
      eventType: event.type,
      errorType: error instanceof Error ? error.name : 'unknown'
    })
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 })
  }
}
