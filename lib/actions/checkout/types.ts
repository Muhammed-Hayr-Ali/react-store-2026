/**
 * @file lib/actions/checkout/types.ts
 * @role Strict TypeScript definitions for the checkout flow and summary payload.
 */

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { Tables } from "@/lib/database/supabase/database.types"
import type {
  OrderWithItems,
  PaymentMethod,
} from "@/lib/actions/orders"
import type { ShippingCalculation } from "@/lib/config/shipping"

export type CheckoutAddressRow = Tables<"addresses">

export interface CheckoutVerifiedItem {
  cart_item_id: string
  product_id: string
  variant_id: string | null
  product_name: string
  variant_name: string | null
  sku: string | null
  image_url: string | null
  quantity: number
  unit_price_cents: number
  line_total_cents: number
  stock_quantity: number
  track_inventory: boolean
}

export interface CheckoutSummaryData {
  addresses: CheckoutAddressRow[]
  defaultAddress: CheckoutAddressRow | null
  items: CheckoutVerifiedItem[]
  subtotalInCents: number
  shipping: ShippingCalculation
  totalInCents: number
  totalItemsCount: number
}

export type CheckoutActionResult<T = void> =
  | { success: true; data: T }
  | {
      success: false
      error: ActionErrorKey
      fieldErrors?: Record<string, string[]>
    }

export type { OrderWithItems, PaymentMethod }