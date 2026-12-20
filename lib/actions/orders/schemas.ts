/**
 * @file lib/actions/orders/schemas.ts
 * @role Zod validation schemas for creating, cancelling, and querying orders.
 */

import { z } from "zod"
import { ORDER_STATUSES, PAYMENT_METHODS } from "./types"

const uuidSchema = z
  .string()
  .trim()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "INVALID_ID"
  )

const intSchema = (options?: { min?: number; positive?: boolean }) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return undefined
      if (typeof val === "bigint") return Number(val)
      if (typeof val === "string") {
        const trimmed = val.trim()
        if (!trimmed) return undefined
        if (!/^[+-]?\d+$/.test(trimmed)) return val
        const parsed = Number(trimmed)
        return Number.isNaN(parsed) ? val : parsed
      }
      return val
    },
    (() => {
      let schema = z
        .number({ error: "Must be a whole number" })
        .int("Decimals are not allowed")
        .refine(Number.isSafeInteger, "Number exceeds safe integer range")

      if (options?.positive) {
        schema = schema.positive("Must be greater than 0")
      }
      if (options?.min !== undefined) {
        schema = schema.min(options.min, `Must be at least ${options.min}`)
      }
      return schema
    })()
  )

export const orderItemInputSchema = z.object({
  product_id: uuidSchema,
  variant_id: uuidSchema.nullable().optional(),
  product_name: z.string().trim().min(1),
  variant_name: z.string().trim().nullable().optional(),
  sku: z.string().trim().nullable().optional(),
  image_url: z.string().trim().nullable().optional(),
  quantity: intSchema({ positive: true }),
  unit_price: intSchema({ min: 0 }),
})

export const createOrderSchema = z.object({
  address_id: uuidSchema.nullable().optional(),
  payment_method: z.enum(PAYMENT_METHODS).default("cash_on_delivery"),
  payment_reference: z.string().trim().max(120).nullable().optional(),
  payment_receipt_url: z.string().trim().max(2048).nullable().optional(),
  delivery_fee: intSchema({ min: 0 }).default(0),
  discount_amount: intSchema({ min: 0 }).default(0),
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
  order_id: uuidSchema,
})

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>

export const getOrderDetailsSchema = z.object({
  order_id: uuidSchema,
})

export type GetOrderDetailsInput = z.infer<typeof getOrderDetailsSchema>

export const orderStatusFilterSchema = z
  .enum(["all", ...ORDER_STATUSES])
  .default("all")

export type OrderStatusFilter = z.infer<typeof orderStatusFilterSchema>