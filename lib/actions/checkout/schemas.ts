/**
 * @file lib/actions/checkout/schemas.ts
 * @role Zod validation schemas for submitting a checkout order from the active cart.
 */

import { z } from "zod"
import { PAYMENT_METHODS } from "@/lib/actions/orders"

const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "INVALID_ADDRESS_ID"
  )

const finiteNumber = (errorMessage: string) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return undefined
      if (typeof val === "bigint") return Number(val)
      if (typeof val === "string") {
        const trimmed = val.trim()
        if (!trimmed) return undefined
        if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return val
        const parsed = Number(trimmed)
        return Number.isNaN(parsed) ? val : parsed
      }
      return val
    },
    z.number({ error: errorMessage }).refine(Number.isFinite, errorMessage)
  )

export const checkoutFromCartSchema = z.object({
  address_id: uuid.nullable().optional(),
  payment_method: z.enum(PAYMENT_METHODS).default("sham_cash"),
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
  latitude: finiteNumber("INVALID_LATITUDE")
    .pipe(z.number().min(-90).max(90))
    .nullable()
    .optional(),
  longitude: finiteNumber("INVALID_LONGITUDE")
    .pipe(z.number().min(-180).max(180))
    .nullable()
    .optional(),
  delivery_notes: z.string().trim().max(500).nullable().optional(),
  payment_reference: z.string().trim().max(120).nullable().optional(),
})

export type CheckoutFromCartInput = z.input<typeof checkoutFromCartSchema>
export type CheckoutFromCartParsed = z.output<typeof checkoutFromCartSchema>