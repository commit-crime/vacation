export const userRoles = ['customer', 'admin'] as const
export type UserRole = (typeof userRoles)[number]

export const storePaymentStatuses = [
  'pending_payment',
  'paid',
  'payment_expired',
  'payment_failed',
  'payment_review',
  'refunded'
] as const
export type StorePaymentStatus = (typeof storePaymentStatuses)[number]

export const storeFulfillmentStatuses = ['unfulfilled', 'fulfilled'] as const
export type StoreFulfillmentStatus = (typeof storeFulfillmentStatuses)[number]

export type SafeUser = {
  id: string
  name: string
  email: string
  role: UserRole
  emailVerified: boolean
  phone: string | null
  shippingAddress: ShippingAddressDTO | null
}

export type ProductDTO = {
  id: string
  slug: string
  name: string
  summary: string
  description: string
  category: string
  imagePath: string
  imageAlt: string
  priceCents: number
  compareAtPriceCents: number | null
  inventoryCount: number
  active: boolean
  featured: boolean
}

export type CartLineDTO = {
  product: ProductDTO
  quantity: number
  lineTotalCents: number
}

export type CartIssueDTO = {
  productId: string
  productName: string
  code: 'unavailable' | 'insufficient_inventory'
  message: string
  availableQuantity: number
}

export type CartQuoteDTO = {
  lines: CartLineDTO[]
  issues: CartIssueDTO[]
  subtotalCents: number
  shippingCents: number
  totalCents: number
  currency: 'usd'
}

export type ShippingAddressDTO = {
  name: string | null
  line1: string | null
  line2: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  country: string | null
}

export type OrderItemDTO = {
  id: string
  productId: string | null
  productName: string
  productSlug: string
  imagePath: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
}

export type OrderDTO = {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string
  customerPhone: string | null
  paymentStatus: StorePaymentStatus
  fulfillmentStatus: StoreFulfillmentStatus
  subtotalCents: number
  shippingCents: number
  totalCents: number
  currency: string
  shippingAddress: ShippingAddressDTO | null
  createdAt: string
  paidAt: string | null
  items: OrderItemDTO[]
}


export type AdminOrderDTO = OrderDTO & {
  amountRefundedCents: number
  stripeCheckoutSessionId: string | null
  stripePaymentIntentId: string | null
  stripeChargeId: string | null
  stripeRefundId: string | null
}


export type AdminCustomerDTO = {
  key: string
  name: string
  email: string
  phone: string | null
  accountUserId: string | null
  accountRole: UserRole | null
  emailVerified: boolean
  registeredAt: string | null
  lastLoginAt: string | null
  orderCount: number
  paidOrderCount: number
  collectedCents: number
  currency: string
  firstOrderAt: string | null
  lastOrderAt: string | null
  orders: AdminOrderDTO[]
}

export type OrderStatusResponse = {
  orderNumber: string
  paymentStatus: StorePaymentStatus
  fulfillmentStatus: StoreFulfillmentStatus
  totalCents: number
  currency: string
}
