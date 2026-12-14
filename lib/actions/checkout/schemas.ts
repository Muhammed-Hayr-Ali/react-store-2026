/**
 * @file lib/actions/checkout/schemas.ts
 * @role Zod validation schemas for submitting a Sham Cash checkout order from the active cart.
 */

import { z } from "zod"
import { PAYMENT_METHODS } from "@/lib/actions/orders"

export const checkoutFromCartSchema = z.object({
  address_id: z.string().uuid("INVALID_ADDRESS_ID").nullable().optional(),
  payment_method: z.enum(PAYMENT_METHODS).default("sham_cash"),
  currency_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "INVALID_CURRENCY"),
  exchange_rate: z.number().positive().default(1),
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
  payment_reference: z.string().trim().max(120).nullable().optional(),
})

export type CheckoutFromCartInput = z.input<typeof checkoutFromCartSchema>
export type CheckoutFromCartParsed = z.output<typeof checkoutFromCartSchema>