/**
 * @file lib/actions/addresses/schema.ts
 * @role Validation schema and inferred input/output types for delivery addresses.
 * @inputs None.
 * @outputs addressSchema, AddressFormInput, and AddressInput types.
 */

import { z } from "zod"

export const addressSchema = z.object({
  label: z.string().trim().max(60).nullable().optional(),
  recipient_name: z.string().trim().min(1, "RECIPIENT_NAME_REQUIRED").max(100),
  phone: z.string().trim().min(6, "PHONE_REQUIRED").max(25),
  country: z
    .string()
    .trim()
    .min(1, "COUNTRY_REQUIRED")
    .max(100)
    .default("Syrian Arab Republic"),
  city: z.string().trim().min(1, "CITY_REQUIRED").max(80),
  area: z.string().trim().max(100).nullable().optional(),
  street_address: z.string().trim().min(1, "STREET_ADDRESS_REQUIRED").max(200),
  building_details: z.string().trim().max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  is_default: z.boolean().optional().default(false),
})

export type AddressFormInput = z.input<typeof addressSchema>
export type AddressInput = z.output<typeof addressSchema>