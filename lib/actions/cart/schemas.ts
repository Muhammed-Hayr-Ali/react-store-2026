import { z } from "zod"

const INT32_MAX = 2_147_483_647

const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Invalid ID"
  )

const rawIntInput = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined
  if (typeof val === "bigint") return Number(val)
  if (typeof val === "string") {
    const trimmed = val.trim()
    if (!trimmed) return undefined
    if (!/^[+-]?\d+$/.test(trimmed)) return val
    return Number(trimmed)
  }
  return val
}, z.unknown())

const safeInt = rawIntInput.pipe(
  z
    .number({ error: "Must be a whole number" })
    .int("Decimals are not allowed")
    .min(0, "Quantity cannot be negative")
    .max(INT32_MAX, "Number exceeds safe integer range")
    .refine(Number.isSafeInteger, "Number exceeds safe integer range")
)

const positiveSafeInt = rawIntInput.pipe(
  z
    .number({ error: "Must be a whole number" })
    .int("Decimals are not allowed")
    .positive("Quantity must be greater than 0")
    .max(INT32_MAX, "Number exceeds safe integer range")
    .refine(Number.isSafeInteger, "Number exceeds safe integer range")
)

export const addToCartSchema = z.object({
  product_id: uuid,
  variant_id: uuid.nullable().optional(),
  quantity: positiveSafeInt.default(1),
})

export const removeCartItemSchema = z.object({
  item_id: z.string().trim().min(1),
})

export const updateCartItemSchema = removeCartItemSchema.extend({
  quantity: safeInt,
})

export type AddToCartInput = z.infer<typeof addToCartSchema>
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>
export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>