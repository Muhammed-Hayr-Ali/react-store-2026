/**
 * @file lib/actions/orders/types.ts
 * @role Strict database-derived TypeScript definitions for orders and order items.
 */

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from "@/lib/database/supabase/database.types"

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const PAYMENT_METHODS = [
  "sham_cash",
  "cash_on_delivery",
  "whatsapp",
  "card",
  "wallet",
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export type OrderRow = Omit<
  Tables<"orders">,
  "status" | "payment_status" | "payment_method"
> & {
  status: OrderStatus
  payment_status: PaymentStatus
  payment_method: PaymentMethod
}

export type OrderInsert = TablesInsert<"orders">

export type CreateOrderDbPayload = Omit<OrderInsert, "order_number"> & {
  order_number?: string
}

export type OrderUpdate = TablesUpdate<"orders">

export type OrderItemRow = Tables<"order_items">
export type OrderItemInsert = TablesInsert<"order_items">
export type OrderItemUpdate = TablesUpdate<"order_items">

export interface OrderWithItems extends OrderRow {
  items: OrderItemRow[]
  customer_avatar?: string | null
}

export type OrderActionResult<T = void> =
  | { success: true; data: T }
  | {
      success: false
      error: ActionErrorKey
      fieldErrors?: Record<string, string[]>
    }