import "server-only"

import { z } from "zod"

import { createServerClient } from "@/lib/database/supabase/server"
import {
  OrderDetailsSchema,
  OrderListItemSchema,
  OrdersDashboardStatsSchema,
  OrdersListResultSchema,
  type GetOrdersListFilters,
  type OrderDetails,
  type OrderStatus,
  type OrdersDashboardStats,
  type OrdersListResult,
} from "@/lib/validations/orders/schemas"

const JoinedOrderSchema = z.object({
  id: z.string().uuid(),
  order_number: z.string(),
  status: z.string(),
  payment_status: z.string(),
  payment_method: z.string(),
  currency_code: z.string(),
  total_amount: z.number(),
  customer_name: z.string().nullable(),
  customer_email: z.string().nullable(),
  customer_phone: z.string().nullable(),
  shipping_address: z.string().nullable(),
  admin_notes: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  order_items: z.array(
    z.object({
      id: z.string().uuid(),
      product_name: z.string(),
      sku: z.string().nullable(),
      quantity: z.number(),
      unit_price: z.number(),
      line_total: z.number(),
      product: z.object({ default_image_url: z.string() }).nullable(),
      variant: z
        .object({
          name: z.string().nullable(),
          image_url: z.string().nullable(),
        })
        .nullable(),
    })
  ),
})

const DashboardStatsRowsSchema = z.array(
  z.object({
    total_orders: z.number().int().nonnegative(),
    pending_orders: z.number().int().nonnegative(),
    in_progress_orders: z.number().int().nonnegative(),
    delivered_orders: z.number().int().nonnegative(),
    currency_code: z.string().regex(/^[A-Z]{3}$/).nullable(),
    total_revenue: z.number().nonnegative(),
  })
)

function escapePostgrestValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\*/g, "\\*")
}

export async function getOrdersList(
  filters: GetOrdersListFilters
): Promise<OrdersListResult> {
  const supabase = await createServerClient()
  const offset = (filters.page - 1) * filters.pageSize
  let query = supabase
    .from("orders")
    .select(
      "id,order_number,status,payment_status,payment_method,currency_code,total_amount,customer_name,customer_email,customer_phone,created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + filters.pageSize - 1)

  if (filters.status) query = query.eq("status", filters.status)

  const search = filters.search.trim()
  if (search) {
    const pattern = `*${escapePostgrestValue(search)}*`
    query = query.or(
      ["order_number", "customer_name", "customer_phone", "customer_email"]
        .map((column) => `${column}.ilike."${pattern}"`)
        .join(",")
    )
  }

  const { data, count, error } = await query
  if (error) throw error

  return OrdersListResultSchema.parse({
    rows: OrderListItemSchema.array().parse(data ?? []),
    total: count ?? 0,
    page: filters.page,
    pageSize: filters.pageSize,
  })
}

export async function getOrderById(
  orderId: string
): Promise<OrderDetails | null> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id,order_number,status,payment_status,payment_method,currency_code,total_amount,customer_name,customer_email,customer_phone,shipping_address,admin_notes,created_at,updated_at,order_items(id,product_name,sku,quantity,unit_price,line_total,product:products!order_items_product_id_fkey(default_image_url),variant:product_variants!order_items_variant_id_fkey(name,image_url))"
    )
    .eq("id", orderId)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const order = JoinedOrderSchema.parse(data)
  return OrderDetailsSchema.parse({
    ...order,
    items: order.order_items.map((item) => ({
      id: item.id,
      product_name: item.product_name,
      variant_name: item.variant?.name ?? null,
      sku: item.sku,
      quantity: item.quantity,
      unit_price: item.unit_price,
      line_total: item.line_total,
      image_url: item.variant?.image_url ?? item.product?.default_image_url ?? null,
    })),
  })
}

export async function getOrdersDashboardStats(): Promise<OrdersDashboardStats> {
  const supabase = await createServerClient()
  const { data, error } = await supabase.rpc(
    "get_marketna_orders_dashboard_stats"
  )
  if (error) throw error
  const rows = DashboardStatsRowsSchema.parse(data)
  if (rows.length === 0) {
    throw new Error("Order dashboard statistics returned no rows.")
  }
  const stats = rows[0]

  return OrdersDashboardStatsSchema.parse({
    totalOrders: stats.total_orders,
    pendingOrders: stats.pending_orders,
    inProgressOrders: stats.in_progress_orders,
    deliveredOrders: stats.delivered_orders,
    revenue: rows.flatMap((row) =>
      row.currency_code
        ? [{ currencyCode: row.currency_code, amount: row.total_revenue }]
        : []
    ),
  })
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  adminNotes?: string | null
): Promise<OrderDetails | null> {
  const supabase = await createServerClient()
  const update: {
    status: OrderStatus
    updated_at: string
    admin_notes?: string | null
  } = {
    status,
    updated_at: new Date().toISOString(),
  }
  if (adminNotes !== undefined) update.admin_notes = adminNotes

  const { data, error } = await supabase
    .from("orders")
    .update(update)
    .eq("id", orderId)
    .select("id")
    .maybeSingle()

  if (error) throw error
  if (!data) return null
  return getOrderById(orderId)
}
