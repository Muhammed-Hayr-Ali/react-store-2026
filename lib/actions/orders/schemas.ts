/**
 * @file lib/actions/orders/schemas.ts
 * @role Zod validation schemas for creating, cancelling, and querying orders.
 */

import { z } from "zod"
import { ORDER_STATUSES, PAYMENT_METHODS } from "./types"

export const orderItemInputSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  product_name: z.string().trim().min(1),
  variant_name: z.string().trim().nullable().optional(),
  sku: z.string().trim().nullable().optional(),
  image_url: z.string().trim().nullable().optional(),
  quantity: z.number().int().positive(),
  unit_price: z.number().nonnegative(),
})

export const createOrderSchema = z.object({
  address_id: z.string().uuid().nullable().optional(),
  payment_method: z.enum(PAYMENT_METHODS).default("cash_on_delivery"),
  currency_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "INVALID_CURRENCY"),
  delivery_fee: z.number().nonnegative().default(0),
  discount_amount: z.number().nonnegative().default(0),
  customer_name: z.string().trim().min(2, "RECIPIENT_NAME_REQUIRED").max(120),
  customer_phone: z.string().trim().min(6, "PHONE_REQUIRED").max(30),
  country: z.string().trim().min(2).max(100).default("Syrian Arab Republic"),
  city: z.string().trim().min(2, "CITY_REQUIRED").max(100),
  area: z.string().trim().max(120).nullable().optional(),
  street_address: z
    .string()
    .trim()
    .min(3, "STREET_ADDRESS_REQUIRED")
    .max(255),
  building_details: z.string().trim().max(255).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  delivery_notes: z.string().trim().max(500).nullable().optional(),
  items: z.array(orderItemInputSchema).min(1, "ORDER_ITEMS_REQUIRED"),
})

export type CreateOrderFormInput = z.input<typeof createOrderSchema>
export type CreateOrderInput = z.output<typeof createOrderSchema>

export const cancelOrderSchema = z.object({
  order_id: z.string().uuid("INVALID_ORDER_ID"),
})

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>

export const getOrderDetailsSchema = z.object({
  order_id: z.string().uuid("INVALID_ORDER_ID"),
})

export type GetOrderDetailsInput = z.infer<typeof getOrderDetailsSchema>

export const orderStatusFilterSchema = z
  .enum(["all", ...ORDER_STATUSES])
  .default("all")

export type OrderStatusFilter = z.infer<typeof orderStatusFilterSchema>