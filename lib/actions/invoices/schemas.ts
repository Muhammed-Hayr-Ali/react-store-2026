// المسار: lib/actions/invoices/schemas.ts

import { z } from "zod"

export const posSaleIdSchema = z.string().uuid("INVALID_POS_SALE_ID")

export const posInvoicesFilterSchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z
    .enum([
      "all",
      "paid",
      "partial",
      "credit",
      "partially_refunded",
      "refunded",
      "voided",
    ])
    .optional()
    .default("all"),
  paymentMethod: z
    .enum(["all", "cash", "credit", "mixed"])
    .optional()
    .default("all"),
  customerProfileId: z.string().uuid("INVALID_CUSTOMER_ID").optional(),
  cashierUserId: z.string().uuid("INVALID_CASHIER_ID").optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  limit: z.number().int().min(1).max(200).optional().default(100),
  offset: z.number().int().min(0).optional().default(0),
})