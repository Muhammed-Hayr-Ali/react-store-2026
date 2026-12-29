import { z } from "zod"

export const recordCreditPaymentSchema = z.object({
  profileId: z.string().uuid("INVALID_PROFILE_ID"),
  amount: z.coerce
    .number()
    .finite()
    .positive("INVALID_PAYMENT_AMOUNT")
    .max(999_999_999_999, "PAYMENT_AMOUNT_TOO_LARGE"),
  paymentMethod: z.enum(["cash", "sham_cash", "card", "transfer", "other"]),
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

export type RecordCreditPaymentInput = z.infer<typeof recordCreditPaymentSchema>
export type UpdateCreditProfileInput = z.infer<typeof updateCreditProfileSchema>