// المسار: lib/actions/invoices/types.ts

export type PosPaymentMethod = "cash" | "credit" | "mixed"

export type PosSaleStatus =
  | "paid"
  | "partial"
  | "credit"
  | "partially_refunded"
  | "refunded"
  | "voided"

export type PosSourceCurrency = "SYP" | "USD"

export interface PosSaleRow {
  id: string
  sale_number: string
  customer_profile_id: string | null
  cashier_user_id: string
  payment_method: PosPaymentMethod
  status: PosSaleStatus
  subtotal_amount: number
  discount_amount: number
  total_amount: number
  paid_amount: number
  credit_amount: number
  refunded_amount: number
  exchange_rate_used: number | null
  has_draft_items: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export interface PosSaleItemRow {
  id: string
  sale_id: string
  product_id: string | null
  variant_id: string | null
  product_name: string
  variant_name: string | null
  sku: string | null
  barcode: string | null
  source_currency: PosSourceCurrency
  source_unit_price: number | null
  exchange_rate_used: number | null
  quantity: number
  returned_quantity: number
  unit_price: number
  unit_cost: number
  line_total: number
  line_profit: number | null
  was_inactive_at_sale: boolean
  created_at: string
}

export interface PosSaleReturnRow {
  id: string
  return_number: string
  sale_id: string
  customer_profile_id: string | null
  processed_by: string
  refund_amount: number
  credit_reduction_amount: number
  cash_refund_amount: number
  reason: string | null
  created_at: string
}

export interface ProfileRow {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  avatar: string | null
  gender: "male" | "female" | "other" | null
  status: "active" | "suspended" | "banned"
  ban_reason: string | null
  banned_at: string | null
  created_at: string
  updated_at: string
  email_verified: boolean | null
  phone_verified: boolean | null
}

export type PosProfileSummary = Pick<
  ProfileRow,
  "id" | "first_name" | "last_name" | "phone" | "email" | "avatar"
>

export interface PosInvoiceItem {
  id: string
  productId: string | null
  variantId: string | null
  productName: string
  variantName: string | null
  sku: string | null
  barcode: string | null
  sourceCurrency: PosSourceCurrency
  sourceUnitPrice: number | null
  exchangeRateUsed: number | null
  quantity: number
  returnedQuantity: number
  unitPrice: number
  unitCost: number
  lineTotal: number
  lineProfit: number
  wasInactiveAtSale: boolean
}

export interface PosInvoiceReturn {
  id: string
  returnNumber: string
  refundAmount: number
  creditReductionAmount: number
  cashRefundAmount: number
  reason: string | null
  createdAt: string
}

export interface PosInvoiceListItem {
  id: string
  saleNumber: string
  customerProfileId: string | null
  customerName: string
  customerPhone: string | null
  customerAvatar: string | null
  customerProfile: PosProfileSummary | null
  cashierUserId: string
  cashierName: string
  paymentMethod: PosPaymentMethod
  status: PosSaleStatus
  subtotalAmount: number
  discountAmount: number
  totalAmount: number
  paidAmount: number
  creditAmount: number
  refundedAmount: number
  exchangeRateUsed: number | null
  hasDraftItems: boolean
  notes: string | null
  createdAt: string
  itemsCount: number
  itemsQuantity: number
}

export interface PosInvoiceDetails extends PosInvoiceListItem {
  updatedAt: string
  items: PosInvoiceItem[]
  returns: PosInvoiceReturn[]
}

export interface PosInvoicesFilterInput {
  search?: string
  status?: PosSaleStatus | "all"
  paymentMethod?: PosPaymentMethod | "all"
  customerProfileId?: string
  cashierUserId?: string
  fromDate?: string
  toDate?: string
  limit?: number
  offset?: number
}

export interface PosInvoicesListPayload {
  items: PosInvoiceListItem[]
  total: number
}