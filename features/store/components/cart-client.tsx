'use client'

import { useEffect, useMemo, useState } from 'react'
import { MAX_CART_ITEM_QUANTITY } from '@/lib/shared/constants/store'
import Link from 'next/link'
import { CreditCard, Loader2, ShieldCheck, Trash2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ui/error-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { ProductImage } from '@/features/store/components/product-image'
import { CART_CHANGED_EVENT, checkoutAttemptKeyForFingerprint, clearStoredCheckoutAttempt, readStoredCart, removeStoredCartItem, updateStoredCartQuantity, type StoredCartItem } from '@/features/store/lib/cart-storage'
import type { CartQuoteDTO, SafeUser } from '@/lib/shared/types/store'
import { cn } from '@/lib/shared/utils/cn'
import { formatMoney } from '@/lib/shared/utils/money'

type CheckoutResponse = {
  checkoutUrl?: string
  error?: { code?: string; message?: string }
}

export function CartClient({ account }: { account: SafeUser | null }) {
  const [items, setItems] = useState<StoredCartItem[] | null>(null)
  const [quoteResult, setQuoteResult] = useState<{ key: string; quote?: CartQuoteDTO; error?: string } | null>(null)
  const [customerName, setCustomerName] = useState(account?.name ?? '')
  const [customerEmail, setCustomerEmail] = useState(account?.email ?? '')
  const [customerPhone, setCustomerPhone] = useState(account?.phone ?? '')
  const [shippingRecipientName, setShippingRecipientName] = useState(account?.shippingAddress?.name ?? account?.name ?? '')
  const [shippingLine1, setShippingLine1] = useState(account?.shippingAddress?.line1 ?? '')
  const [shippingLine2, setShippingLine2] = useState(account?.shippingAddress?.line2 ?? '')
  const [shippingCity, setShippingCity] = useState(account?.shippingAddress?.city ?? '')
  const [shippingState, setShippingState] = useState(account?.shippingAddress?.state ?? '')
  const [shippingPostalCode, setShippingPostalCode] = useState(account?.shippingAddress?.postalCode ?? '')
  const [shippingCountry, setShippingCountry] = useState(account?.shippingAddress?.country ?? 'US')
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    function sync() {
      setItems(readStoredCart())
    }
    sync()
    window.addEventListener(CART_CHANGED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CART_CHANGED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const cartSignature = useMemo(
    () => (items ? JSON.stringify([...items].sort((left, right) => left.productId.localeCompare(right.productId))) : ''),
    [items]
  )

  useEffect(() => {
    if (!items || items.length === 0) return
    const controller = new AbortController()
    async function loadQuote() {
      try {
        const response = await fetch('/api/store/cart', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ items }),
          signal: controller.signal
        })
        const body = (await response.json()) as CartQuoteDTO & { error?: { message?: string } }
        if (!response.ok) throw new Error(body.error?.message ?? 'The cart could not be priced.')
        if (!controller.signal.aborted) setQuoteResult({ key: cartSignature, quote: body })
      } catch (error) {
        if (controller.signal.aborted) return
        setQuoteResult({ key: cartSignature, error: error instanceof Error ? error.message : 'The cart could not be priced.' })
      }
    }
    loadQuote()
    return () => controller.abort()
  }, [items, cartSignature])

  const quote = items?.length && quoteResult?.key === cartSignature ? quoteResult.quote ?? null : null
  const quoteError = items?.length && quoteResult?.key === cartSignature ? quoteResult.error ?? null : null
  const loadingQuote = Boolean(items?.length && quoteResult?.key !== cartSignature)
  const linesByProductId = useMemo(() => new Map((quote?.lines ?? []).map((line) => [line.product.id, line])), [quote])
  const unavailableIssues = quote?.issues.filter((issue) => issue.code === 'unavailable') ?? []
  const guestCustomerReady = customerName.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
  const shippingReady = Boolean(
    shippingLine1.trim().length >= 2 &&
    shippingCity.trim().length >= 2 &&
    shippingState.trim().length >= 2 &&
    /^[A-Za-z0-9][A-Za-z0-9 -]{2,19}$/.test(shippingPostalCode.trim()) &&
    shippingCountry === 'US'
  )
  const customerReady = (Boolean(account) || guestCustomerReady) && shippingReady
  const canCheckout = Boolean(items?.length && quote?.lines.length && quote.issues.length === 0 && customerReady && !loadingQuote && !submitting)

  function changeQuantity(productId: string, quantity: number) {
    updateStoredCartQuantity(productId, quantity)
  }

  async function submitCheckout() {
    if (!items || !quote) return
    setServerError(null)
    setSubmitting(true)

    try {
      const quantities = new Map<string, number>()
      for (const item of items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity)
      const normalizedItems = [...quantities.entries()].map(([productId, quantity]) => ({ productId, quantity }))
      const customer = {
        name: (account?.name ?? customerName).trim(),
        email: (account?.email ?? customerEmail).trim().toLowerCase(),
        ...(customerPhone.trim() ? { phone: customerPhone.trim() } : {})
      }
      const shippingAddress = {
        name: (shippingRecipientName.trim() || customer.name).trim(),
        line1: shippingLine1.trim(),
        ...(shippingLine2.trim() ? { line2: shippingLine2.trim() } : {}),
        city: shippingCity.trim(),
        state: shippingState.trim(),
        postalCode: shippingPostalCode.trim(),
        country: 'US' as const
      }
      const payloadFingerprint = JSON.stringify({
        customer: { name: customer.name, email: customer.email, phone: customer.phone ?? null },
        items: normalizedItems.sort((a, b) => a.productId.localeCompare(b.productId)),
        shippingAddress: {
          name: shippingAddress.name,
          line1: shippingAddress.line1,
          line2: shippingAddress.line2 ?? null,
          city: shippingAddress.city,
          state: shippingAddress.state,
          postalCode: shippingAddress.postalCode,
          country: shippingAddress.country
        }
      })
      const payload = { items: normalizedItems, customer, shippingAddress, idempotencyKey: await checkoutAttemptKeyForFingerprint(payloadFingerprint) }

      const response = await fetch('/api/store/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const body = (await response.json()) as CheckoutResponse
      if (!response.ok || !body.checkoutUrl) {
        const checkoutError = new Error(body.error?.message ?? 'Payment could not be started. Please try again.') as Error & { code?: string }
        if (body.error?.code) checkoutError.code = body.error.code
        throw checkoutError
      }
      window.location.assign(body.checkoutUrl)
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === 'payment_startup_failed' || code === 'checkout_no_longer_open') {
        clearStoredCheckoutAttempt()
      }
      setServerError(error instanceof Error ? error.message : 'Payment could not be started. Please try again.')
      setSubmitting(false)
      setItems((current) => (current ? [...current] : current))
    }
  }

  if (items === null) {
    return <div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-coral" aria-hidden /><p className="mt-4 text-sm font-bold text-ink/65">Loading your cart…</p></div>
  }

  if (items.length === 0) {
    return (
      <div className="premium-card px-6 py-16 text-center">
        <p className="editorial-label text-coral">Your cart is empty</p>
        <h1 className="mt-3 font-display text-6xl leading-[0.84] tracking-[-0.05em] text-ink">Start with something useful.</h1>
        <p className="mx-auto mt-4 max-w-xl leading-7 text-ink/68">Browse the catalog and add products here. You can check out as a guest or sign in first to attach the order directly to your account.</p>
        <Link href="/shop" className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}>Shop products</Link>
      </div>
    )
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_25rem] xl:items-start">
      <section aria-labelledby="cart-items" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="editorial-label text-coral">Review</p>
            <h1 id="cart-items" className="mt-2 font-display text-6xl leading-[0.84] tracking-[-0.05em] text-ink">Your cart</h1>
          </div>
          {loadingQuote ? <p className="flex items-center gap-2 text-sm font-bold text-pine"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Updating…</p> : null}
        </div>

        {quoteError ? <ErrorMessage>{quoteError}</ErrorMessage> : null}
        {quote?.issues.length ? (
          <div className="rounded-2xl border border-[#a63c26]/22 bg-[#a63c26]/8 p-4">
            <p className="font-bold text-[#a63c26]">Some cart items need attention before checkout.</p>
            <ul className="mt-2 list-disc pl-5 text-sm leading-6 text-ink/72">
              {quote.issues.map((issue) => <li key={`${issue.productId}-${issue.code}`}>{issue.productName}: {issue.message}</li>)}
            </ul>
          </div>
        ) : null}

        {unavailableIssues.length ? (
          <div className="rounded-2xl border border-ink/10 bg-porcelain/82 p-4">
            <p className="editorial-label text-moss">Unavailable items</p>
            {unavailableIssues.map((issue) => (
              <div key={issue.productId} className="mt-3 flex items-center justify-between gap-4 border-t border-ink/10 pt-3">
                <p className="text-sm font-bold text-ink/70">{issue.productName}</p>
                <Button type="button" variant="ghost" size="sm" onClick={() => removeStoredCartItem(issue.productId)}><Trash2 className="h-4 w-4" aria-hidden /> Remove</Button>
              </div>
            ))}
          </div>
        ) : null}

        {items.map((item) => {
          const line = linesByProductId.get(item.productId)
          if (!line) return null
          const maxQuantity = Math.max(0, Math.min(MAX_CART_ITEM_QUANTITY, line.product.inventoryCount))
          const quantityOptions = Array.from(new Set([...Array.from({ length: Math.max(1, maxQuantity) }, (_, index) => index + 1), line.quantity])).sort((left, right) => left - right)
          return (
            <article key={item.productId} className="grid gap-4 rounded-[1.5rem] border border-ink/10 bg-porcelain/88 p-4 shadow-[0_16px_45px_rgb(16_36_47/0.06)] sm:grid-cols-[8rem_minmax(0,1fr)] sm:p-5">
              <Link href={`/shop/${line.product.slug}`} className="block overflow-hidden rounded-2xl border border-ink/10 bg-sand">
                <ProductImage src={line.product.imagePath} alt={line.product.imageAlt} sizes="8rem" className="aspect-square" />
              </Link>
              <div className="min-w-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row">
                  <div>
                    <p className="editorial-label text-coral">{line.product.category}</p>
                    <Link href={`/shop/${line.product.slug}`} className="mt-1 block font-display text-3xl leading-none tracking-[-0.03em] text-ink hover:text-coral">{line.product.name}</Link>
                    <p className="mt-2 text-sm text-ink/62">{formatMoney(line.product.priceCents)} each</p>
                  </div>
                  <p className="font-display text-3xl leading-none tracking-[-0.03em] text-pine">{formatMoney(line.lineTotalCents)}</p>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                  <div className="flex items-center gap-3">
                    <Label htmlFor={`quantity-${item.productId}`} className="mb-0">Qty</Label>
                    <Select id={`quantity-${item.productId}`} value={line.quantity} onChange={(event) => changeQuantity(item.productId, Number.parseInt(event.target.value, 10))} className="h-10 w-20">
                      {quantityOptions.map((count) => <option key={count} value={count}>{count > maxQuantity ? `${count} (only ${line.product.inventoryCount} available)` : count}</option>)}
                    </Select>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeStoredCartItem(item.productId)}><Trash2 className="h-4 w-4" aria-hidden /> Remove</Button>
                </div>
              </div>
            </article>
          )
        })}
      </section>

      <aside aria-labelledby="checkout-summary" className="premium-card-dark p-5 text-shell sm:p-6 xl:sticky xl:top-24">
        <p className="editorial-label text-sun">Secure checkout</p>
        <h2 id="checkout-summary" className="mt-2 font-display text-4xl leading-none tracking-[-0.035em]">Order summary</h2>
        <dl className="mt-6 space-y-3 border-y border-shell/16 py-5 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-shell/65">Subtotal</dt><dd className="font-bold">{formatMoney(quote?.subtotalCents ?? 0)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-shell/65">Shipping</dt><dd className="font-bold">{formatMoney(quote?.shippingCents ?? 0)}</dd></div>
          <div className="flex justify-between gap-4 text-lg"><dt className="font-bold">Total</dt><dd className="font-display text-4xl leading-none tracking-[-0.035em] text-sun">{formatMoney(quote?.totalCents ?? 0)}</dd></div>
        </dl>

        <div className="mt-5 space-y-4">
          {account ? (
            <div className="rounded-2xl border border-shell/14 bg-shell/7 p-4">
              <p className="editorial-label text-sun">Signed in</p>
              <p className="mt-2 font-bold">{account.name}</p>
              <p className="text-sm text-shell/66">{account.email}</p>
              <p className="mt-2 text-xs leading-5 text-shell/58">This order will be attached directly to your account.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="customerName" className="text-shell">Name</Label>
                <Input id="customerName" autoComplete="name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="input-dark" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerEmail" className="text-shell">Email</Label>
                <Input id="customerEmail" type="email" autoComplete="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} className="input-dark" />
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="customerPhone" className="text-shell">Phone <span className="font-normal text-shell/45">(optional)</span></Label>
            <Input id="customerPhone" type="tel" autoComplete="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className="input-dark" />
          </div>

          <fieldset className="border-t border-shell/12 pt-4">
            <legend className="editorial-label text-sun">Shipping address</legend>
            {account?.shippingAddress ? <p className="mt-2 text-xs leading-5 text-shell/58">Prefilled from your profile. Changes here apply only to this order.</p> : null}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-2">
                <Label htmlFor="checkoutShippingName" className="text-shell">Recipient name</Label>
                <Input id="checkoutShippingName" autoComplete="shipping name" maxLength={120} value={shippingRecipientName} onChange={(event) => setShippingRecipientName(event.target.value)} className="input-dark" placeholder={account?.name ?? 'Recipient name'} />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="checkoutShippingLine1" className="text-shell">Address line 1</Label>
                <Input id="checkoutShippingLine1" autoComplete="shipping address-line1" required minLength={2} maxLength={160} value={shippingLine1} onChange={(event) => setShippingLine1(event.target.value)} className="input-dark" />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="checkoutShippingLine2" className="text-shell">Address line 2 <span className="font-normal text-shell/45">(optional)</span></Label>
                <Input id="checkoutShippingLine2" autoComplete="shipping address-line2" maxLength={160} value={shippingLine2} onChange={(event) => setShippingLine2(event.target.value)} className="input-dark" />
              </div>
              <div className="col-span-2 space-y-2 sm:col-span-1">
                <Label htmlFor="checkoutShippingCity" className="text-shell">City</Label>
                <Input id="checkoutShippingCity" autoComplete="shipping address-level2" required minLength={2} maxLength={100} value={shippingCity} onChange={(event) => setShippingCity(event.target.value)} className="input-dark" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="checkoutShippingState" className="text-shell">State</Label>
                <Input id="checkoutShippingState" autoComplete="shipping address-level1" required minLength={2} maxLength={100} value={shippingState} onChange={(event) => setShippingState(event.target.value)} className="input-dark" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="checkoutShippingPostal" className="text-shell">ZIP code</Label>
                <Input id="checkoutShippingPostal" autoComplete="shipping postal-code" required maxLength={20} value={shippingPostalCode} onChange={(event) => setShippingPostalCode(event.target.value)} className="input-dark" />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="checkoutShippingCountry" className="text-shell">Country</Label>
                <Select id="checkoutShippingCountry" autoComplete="shipping country" value={shippingCountry} onChange={(event) => setShippingCountry(event.target.value)} className="input-dark">
                  <option value="US">United States</option>
                </Select>
              </div>
            </div>
          </fieldset>
        </div>

        {serverError ? <ErrorMessage className="mt-4 text-[#ffb59f]">{serverError}</ErrorMessage> : null}
        {!customerReady ? <p className="mt-4 text-xs font-bold uppercase tracking-[0.13em] text-shell/52">Enter contact and complete shipping details to continue.</p> : null}
        <Button type="button" size="lg" className="mt-6 w-full" disabled={!canCheckout} onClick={submitCheckout}>
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <CreditCard className="h-5 w-5" aria-hidden />}
          Continue to secure checkout
        </Button>
        {!account ? <p className="mt-3 text-center text-xs text-shell/58"><Link href="/login?next=/cart" className="underline decoration-shell/40 underline-offset-4 hover:text-sun">Log in</Link> or <Link href="/signup?next=/cart" className="underline decoration-shell/40 underline-offset-4 hover:text-sun">create an account</Link> before checkout if you want the order attached immediately.</p> : null}
        <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-shell/58"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sun" aria-hidden /> Payment happens on Stripe-hosted checkout. Card details never touch this website; the shipping address above is attached to your order.</p>
      </aside>
    </div>
  )
}
