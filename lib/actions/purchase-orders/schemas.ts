/**
 * @file lib/actions/purchase-orders/schemas.ts
 * @description Zod validation schemas for standalone purchase order lines, dividers, optional notes, and print payloads.
 */
import { z } from "zod"

export const purchaseOrderCurrencySchema = z.enum(["SYP", "USD"])

export const purchaseOrderLineKindSchema = z.enum(["item", "divider"])

export const purchaseOrderLineInputSchema = z.object({
  kind: purchaseOrderLineKindSchema.optional().default("item"),
  productId: z.string().uuid().nullable().optional().default(null),
  name: z
    .string()
    .trim()
    .min(1, "PRODUCT_NAME_REQUIRED")
    .max(255, "PRODUCT_NAME_TOO_LONG"),
  packCost: z
    .number()
    .finite()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER)
    .default(0),
  currency: purchaseOrderCurrencySchema.default("SYP"),
  quantity: z.number().int().min(0).max(1_000_000).default(1),
  isCustom: z.boolean().default(false),
})

export const purchaseOrderPrintPayloadSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  createdAt: z.date().optional(),
  includePrices: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional(),
  items: z.array(purchaseOrderLineInputSchema).min(1),
  totalSyp: z.number().finite().nonnegative(),
  totalUsd: z.number().finite().nonnegative(),
})

export type PurchaseOrderLineInput = z.infer<typeof purchaseOrderLineInputSchema>
export type PurchaseOrderPrintSchemaInput = z.infer<
  typeof purchaseOrderPrintPayloadSchema
>