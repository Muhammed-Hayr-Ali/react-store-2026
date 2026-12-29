// المسار: lib/actions/pos/pos-credits/schemas.ts
// الوظيفة: مخططات التحقق (Zod) لتسديد الذمم (كاش فقط)، تعديل السقف، الحظر، التسويات، وفحص الأهلية.

import { z } from "zod"

export const recordCreditPaymentSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  amount: z.coerce
    .number()
    .finite()
    .positive("INVALID_PAYMENT_AMOUNT")
    .max(999_999_999_999, "PAYMENT_AMOUNT_TOO_LARGE"),
  paymentMethod: z.literal("cash").default("cash"),
  referenceNote: z
    .string()
    .trim()
    .max(255, "REFERENCE_NOTE_TOO_LONG")
    .nullable()
    .optional(),
})

export const updateCreditProfileSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  creditLimit: z.coerce
    .number()
    .int()
    .min(0, "INVALID_CREDIT_LIMIT")
    .max(999_999_999_999, "CREDIT_LIMIT_TOO_LARGE"),
  isCreditBlocked: z.boolean(),
  notes: z.string().trim().max(500).nullable().optional(),
})

export const setCreditLimitSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  creditLimit: z.coerce
    .number()
    .int()
    .min(0, "INVALID_CREDIT_LIMIT")
    .max(999_999_999_999, "CREDIT_LIMIT_TOO_LARGE"),
  notes: z.string().trim().max(500).nullable().optional(),
})

export const toggleCreditBlockSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  isCreditBlocked: z.boolean(),
  notes: z.string().trim().max(500).nullable().optional(),
})

export const recordCreditAdjustmentSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  direction: z.enum(["debit", "credit"]),
  amount: z.coerce
    .number()
    .finite()
    .positive("INVALID_ADJUSTMENT_AMOUNT")
    .max(999_999_999_999, "PAYMENT_AMOUNT_TOO_LARGE"),
  referenceNote: z
    .string()
    .trim()
    .min(1, "ADJUSTMENT_REASON_REQUIRED")
    .max(255, "REFERENCE_NOTE_TOO_LONG"),
})

export const checkCreditEligibilitySchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  requestedCreditAmount: z.coerce
    .number()
    .finite()
    .min(0, "INVALID_CREDIT_AMOUNT"),
})

export type RecordCreditPaymentInput = z.infer<typeof recordCreditPaymentSchema>
export type UpdateCreditProfileInput = z.infer<typeof updateCreditProfileSchema>
export type SetCreditLimitInput = z.infer<typeof setCreditLimitSchema>
export type ToggleCreditBlockInput = z.infer<typeof toggleCreditBlockSchema>
export type RecordCreditAdjustmentInput = z.infer<
  typeof recordCreditAdjustmentSchema
>
export type CheckCreditEligibilityInput = z.infer<
  typeof checkCreditEligibilitySchema
>