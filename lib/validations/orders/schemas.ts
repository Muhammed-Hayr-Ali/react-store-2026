import { z } from "zod"

export const OrderStatusSchema = z.enum([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
])

export const OrderPaymentStatusSchema = z.enum([
  "pending",
  "paid",
  "failed",
  "refunded",
])

export const GetOrdersListSchema = z.object({
  search: z.string().trim().max(120).default(""),
  status: OrderStatusSchema.optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(10),
})

export const OrderListItemSchema = z.object({
  id: z.string().uuid(),
  order_number: z.string(),
  status: OrderStatusSchema,
  payment_status: OrderPaymentStatusSchema,
  payment_method: z.string(),
  currency_code: z.string().regex(/^[A-Z]{3}$/),
  total_amount: z.number().nonnegative(),
  customer_name: z.string().nullable(),
  customer_email: z.string().nullable(),
  customer_phone: z.string().nullable(),
  created_at: z.string(),
})

export const OrderItemSchema = z.object({
  id: z.string().uuid(),
  product_name: z.string(),
  variant_name: z.string().nullable(),
  sku: z.string().nullable(),
  quantity: z.number().int().positive(),
  unit_price: z.number().nonnegative(),
  line_total: z.number().nonnegative(),
  image_url: z.string().nullable(),
})

export const OrderDetailsSchema = OrderListItemSchema.extend({
  updated_at: z.string(),
  shipping_address: z.string().nullable(),
  admin_notes: z.string().nullable(),
  items: z.array(OrderItemSchema),
})

export const OrdersListResultSchema = z.object({
  rows: z.array(OrderListItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
})

export const OrdersDashboardStatsSchema = z.object({
  totalOrders: z.number().int().nonnegative(),
  pendingOrders: z.number().int().nonnegative(),
  inProgressOrders: z.number().int().nonnegative(),
  deliveredOrders: z.number().int().nonnegative(),
  revenue: z.array(
    z.object({
      currencyCode: z.string().regex(/^[A-Z]{3}$/),
      amount: z.number().nonnegative(),
    })
  ),
})

export const UpdateOrderStatusSchema = z.object({
  orderId: z.string().uuid(),
  status: OrderStatusSchema,
  adminNotes: z.string().trim().max(2000).nullable().optional(),
})

export type OrderStatus = z.infer<typeof OrderStatusSchema>
export type OrderPaymentStatus = z.infer<typeof OrderPaymentStatusSchema>
export type GetOrdersListInput = z.input<typeof GetOrdersListSchema>
export type GetOrdersListFilters = z.output<typeof GetOrdersListSchema>
export type OrderListItem = z.infer<typeof OrderListItemSchema>
export type OrderDetails = z.infer<typeof OrderDetailsSchema>
export type OrderItem = z.infer<typeof OrderItemSchema>
export type OrdersListResult = z.infer<typeof OrdersListResultSchema>
export type OrdersDashboardStats = z.infer<
  typeof OrdersDashboardStatsSchema
>
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>
