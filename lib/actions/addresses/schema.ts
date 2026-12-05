/**
 * @file lib/actions/addresses/schema.ts
 * @role Validation schemas for user delivery addresses.
 * @inputs None (types/schemas only).
 * @outputs addressSchema, setDefaultAddressSchema, deleteAddressSchema
 */
import { z } from "zod"

export const addressSchema = z.object({
  id: z.string().uuid("INVALID_ADDRESS_ID").optional(),
  label: z.string().trim().max(60, "ADDRESS_LABEL_TOO_LONG").nullable().optional(),
  recipient_name: z
    .string()
    .trim()
    .min(2, "RECIPIENT_NAME_TOO_SHORT")
    .max(120, "RECIPIENT_NAME_TOO_LONG"),
  phone: z
    .string()
    .trim()
    .min(6, "PHONE_TOO_SHORT")
    .max(30, "PHONE_TOO_LONG"),
  city: z
    .string()
    .trim()
    .min(2, "CITY_TOO_SHORT")
    .max(80, "CITY_TOO_LONG"),
  area: z.string().trim().max(100, "AREA_TOO_LONG").nullable().optional(),
  street_address: z
    .string()
    .trim()
    .min(3, "STREET_ADDRESS_TOO_SHORT")
    .max(250, "STREET_ADDRESS_TOO_LONG"),
  building_details: z
    .string()
    .trim()
    .max(250, "BUILDING_DETAILS_TOO_LONG")
    .nullable()
    .optional(),
  latitude: z
    .number()
    .min(-90, "INVALID_LATITUDE")
    .max(90, "INVALID_LATITUDE")
    .nullable()
    .optional(),
  longitude: z
    .number()
    .min(-180, "INVALID_LONGITUDE")
    .max(180, "INVALID_LONGITUDE")
    .nullable()
    .optional(),
  is_default: z.boolean().optional().default(false),
})

export const setDefaultAddressSchema = z.object({
  address_id: z.string().uuid("INVALID_ADDRESS_ID"),
})

export const deleteAddressSchema = z.object({
  address_id: z.string().uuid("INVALID_ADDRESS_ID"),
})

export type AddressFormInput = z.input<typeof addressSchema>
export type AddressInput = z.infer<typeof addressSchema>
export type SetDefaultAddressInput = z.infer<typeof setDefaultAddressSchema>
export type DeleteAddressInput = z.infer<typeof deleteAddressSchema>