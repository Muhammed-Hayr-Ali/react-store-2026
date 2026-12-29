// المسار: lib/actions/orders/order-invoices-types.ts.ts

import { Tables } from "@/lib/database/supabase/database.types"


export type OrderRow = Tables<"orders">
export type OrderItemRow = Tables<"order_items">
export type ProfileRow = Tables<"profiles">

export type OrderStatus = OrderRow["status"]
export type OrderPaymentStatus = OrderRow["payment_status"]
export type OrderPaymentMethod = OrderRow["payment_method"]

export type InvoiceCustomerSummary = Pick<
  ProfileRow,
  "id" | "first_name" | "last_name" | "phone" | "email" | "avatar"
>

export interface InvoiceItem {
  id: OrderItemRow["id"]
  productId: OrderItemRow["product_id"]
  variantId: OrderItemRow["variant_id"]
  productName: OrderItemRow["product_name"]
  variantName: OrderItemRow["variant_name"]
  sku: OrderItemRow["sku"]
  imageUrl: OrderItemRow["image_url"]
  quantity: OrderItemRow["quantity"]
  unitPrice: OrderItemRow["unit_price"]
  unitCost: OrderItemRow["unit_cost"]
  lineTotal: OrderItemRow["line_total"]
  lineProfit: number
  sourceCurrency: "SYP" | "USD"
  sourceUnitPrice: OrderItemRow["source_unit_price"]
  exchangeRateUsed: OrderItemRow["exchange_rate_used"]
}

export interface InvoiceListItem {
  id: OrderRow["id"]
  orderNumber: OrderRow["order_number"]
  userId: OrderRow["user_id"]
  customerName: OrderRow["customer_name"]
  customerPhone: OrderRow["customer_phone"]
  customerProfile: InvoiceCustomerSummary | null
  status: OrderStatus
  paymentStatus: OrderPaymentStatus
  paymentMethod: OrderPaymentMethod
  subtotalAmount: OrderRow["subtotal_amount"]
  deliveryFee: OrderRow["delivery_fee"]
  discountAmount: OrderRow["discount_amount"]
  totalAmount: OrderRow["total_amount"]
  exchangeRateUsed: OrderRow["exchange_rate_used"]
  paymentReference: OrderRow["payment_reference"]
  paymentReceiptUrl: OrderRow["payment_receipt_url"]
  createdAt: OrderRow["created_at"]
  itemsCount: number
}

export interface InvoiceDetails extends InvoiceListItem {
  addressId: OrderRow["address_id"]
  country: OrderRow["country"]
  city: OrderRow["city"]
  area: OrderRow["area"]
  streetAddress: OrderRow["street_address"]
  buildingDetails: OrderRow["building_details"]
  deliveryNotes: OrderRow["delivery_notes"]
  updatedAt: OrderRow["updated_at"]
  items: InvoiceItem[]
}

export interface InvoicesFilterInput {
  search?: string
  status?: OrderStatus | "all"
  paymentStatus?: OrderPaymentStatus | "all"
  paymentMethod?: OrderPaymentMethod | "all"
  userId?: string
  fromDate?: string
  toDate?: string
  limit?: number
  offset?: number
}

export interface InvoicesListPayload {
  items: InvoiceListItem[]
  total: number
}