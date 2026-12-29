// المسار: lib/actions/invoices/schemas.ts

import { z } from "zod"

export const invoiceIdSchema = z.string().uuid("INVALID_ORDER_ID")

export const invoicesFilterSchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z
    .enum([
      "all",
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ])
    .optional()
    .default("all"),
  paymentStatus: z
    .enum(["all", "pending", "paid", "failed", "refunded"])
    .optional()
    .default("all"),
  paymentMethod: z
    .enum(["all", "sham_cash", "cash_on_delivery", "whatsapp", "card", "wallet"])
    .optional()
    .default("all"),
  userId: z.string().uuid("INVALID_USER_ID").optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  limit: z.number().int().min(1).max(100).optional().default(20),
  offset: z.number().int().min(0).optional().default(0),
})