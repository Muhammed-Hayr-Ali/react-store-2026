/**
 * @file lib/actions/cart/schemas.ts
 * @role Zod validation schemas and input types for cart mutations.
 */
import { z } from "zod"

// شكل UUID فقط دون التحقق من رقم الإصدار، حتى لا تُرفض المعرّفات المولّدة يدوياً
const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Invalid ID"
  )

export const addToCartSchema = z.object({
  product_id: uuid,
  variant_id: uuid.nullable().optional(),
  quantity: z.number().int().positive().default(1),
})

export const removeCartItemSchema = z.object({
  // معرّف `cart_items` للمستخدم، أو `guest:productId:variantId` للزائر
  item_id: z.string().min(1),
})

export const updateCartItemSchema = removeCartItemSchema.extend({
  // صفر أو أقل يعني حذف العنصر
  quantity: z.number().int(),
})

export type AddToCartInput = z.infer<typeof addToCartSchema>
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>
export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>
