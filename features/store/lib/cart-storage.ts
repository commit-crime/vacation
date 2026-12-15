import { MAX_CART_ITEM_QUANTITY } from '@/lib/shared/constants/store'
import { isUuid } from '@/lib/shared/utils/uuid'

export type StoredCartItem = {
  productId: string
  quantity: number
}

const CART_KEY = 'golden-hour-store-cart-v1'
const CHECKOUT_ATTEMPT_KEY = 'golden-hour-checkout-attempt-v1'
const CHECKOUT_ATTEMPT_TTL_MS = 2 * 60 * 60 * 1000
export const CART_CHANGED_EVENT = 'golden-hour-cart-changed'

function isValidStoredItem(value: unknown): value is StoredCartItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.productId === 'string' && isUuid(item.productId) && typeof item.quantity === 'number' && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= MAX_CART_ITEM_QUANTITY
}

type StoredCheckoutAttempt = {
  fingerprintHash: string
  key: string
  createdAt: number
}

let memoryCheckoutAttempt: StoredCheckoutAttempt | null = null
let memoryCartItems: StoredCartItem[] = []
const inFlightCheckoutAttemptKeys = new Map<string, Promise<string>>()

function isValidCheckoutAttempt(value: unknown): value is StoredCheckoutAttempt {
  if (!value || typeof value !== 'object') return false
  const attempt = value as Record<string, unknown>
  return typeof attempt.fingerprintHash === 'string' && typeof attempt.key === 'string' && isUuid(attempt.key) && typeof attempt.createdAt === 'number' && Number.isFinite(attempt.createdAt)
}

function usableCheckoutAttempt(attempt: StoredCheckoutAttempt | null, fingerprintHash: string) {
  return attempt && attempt.fingerprintHash === fingerprintHash && Date.now() - attempt.createdAt < CHECKOUT_ATTEMPT_TTL_MS ? attempt : null
}

async function hashCheckoutFingerprint(fingerprint: string) {
  if (crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint))
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  }
  let hash = 0
  for (let index = 0; index < fingerprint.length; index += 1) hash = Math.imul(hash ^ fingerprint.charCodeAt(index), 0x01000193) >>> 0
  return `fallback-${hash.toString(16)}`
}

async function resolveCheckoutAttemptKey(fingerprint: string) {
  if (typeof window === 'undefined') return crypto.randomUUID()
  const fingerprintHash = await hashCheckoutFingerprint(fingerprint)
  try {
    const raw = window.localStorage.getItem(CHECKOUT_ATTEMPT_KEY)
    const parsed = raw ? JSON.parse(raw) as unknown : null
    const persisted = usableCheckoutAttempt(isValidCheckoutAttempt(parsed) ? parsed : null, fingerprintHash)
    if (persisted) {
      memoryCheckoutAttempt = persisted
      return persisted.key
    }
  } catch {
  }
  const memory = usableCheckoutAttempt(memoryCheckoutAttempt, fingerprintHash)
  if (memory) return memory.key
  const attempt: StoredCheckoutAttempt = { fingerprintHash, key: crypto.randomUUID(), createdAt: Date.now() }
  memoryCheckoutAttempt = attempt
  try {
    window.localStorage.setItem(CHECKOUT_ATTEMPT_KEY, JSON.stringify(attempt))
  } catch {
  }
  return attempt.key
}

export function checkoutAttemptKeyForFingerprint(fingerprint: string) {
  const inFlight = inFlightCheckoutAttemptKeys.get(fingerprint)
  if (inFlight) return inFlight
  const promise = resolveCheckoutAttemptKey(fingerprint)
  inFlightCheckoutAttemptKeys.set(fingerprint, promise)
  promise.then(
    () => inFlightCheckoutAttemptKeys.delete(fingerprint),
    () => inFlightCheckoutAttemptKeys.delete(fingerprint)
  )
  return promise
}

export function clearStoredCheckoutAttempt() {
  memoryCheckoutAttempt = null
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(CHECKOUT_ATTEMPT_KEY)
  } catch {
  }
}

export function readStoredCart(): StoredCartItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CART_KEY)
    if (!raw) {
      memoryCartItems = []
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      memoryCartItems = []
      return []
    }
    memoryCartItems = parsed.filter(isValidStoredItem)
    return memoryCartItems
  } catch {
    return memoryCartItems
  }
}

export function writeStoredCart(items: StoredCartItem[]) {
  if (typeof window === 'undefined') return
  memoryCartItems = items
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(items))
  } catch {
  }
  window.dispatchEvent(new CustomEvent(CART_CHANGED_EVENT))
}

export function clearStoredCart() {
  writeStoredCart([])
}

export function addStoredCartItem(productId: string, quantity: number) {
  const items = readStoredCart()
  const existing = items.find((item) => item.productId === productId)
  if (existing) existing.quantity = Math.min(MAX_CART_ITEM_QUANTITY, existing.quantity + quantity)
  else items.push({ productId, quantity: Math.min(MAX_CART_ITEM_QUANTITY, quantity) })
  writeStoredCart(items)
}

export function updateStoredCartQuantity(productId: string, quantity: number) {
  const items = readStoredCart()
  const next = quantity <= 0 ? items.filter((item) => item.productId !== productId) : items.map((item) => (item.productId === productId ? { ...item, quantity: Math.min(MAX_CART_ITEM_QUANTITY, quantity) } : item))
  writeStoredCart(next)
}

export function removeStoredCartItem(productId: string) {
  writeStoredCart(readStoredCart().filter((item) => item.productId !== productId))
}
