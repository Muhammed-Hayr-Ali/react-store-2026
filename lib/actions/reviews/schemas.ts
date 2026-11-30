/**
 * @file lib/actions/reviews/schemas.ts
 * @role Zod schemas for validating product review operations (create, update & moderate).
 * @inputs None (types/schemas/re-exports only).
 * @outputs createReviewSchema, updateReviewSchema, updateReviewStatusSchema, getReviewsSchema, CreateReviewInput, UpdateReviewInput, UpdateReviewStatusInput, GetReviewsInput
 */
import { z } from "zod"

// مخطط إضافة تعليق وتقييم جديد من قبل المستخدم


// مخطط تحديث محتوى وتقييم التعليق (للمالك أو المشرف)


// مخطط تحديث حالة التعليق (القبول أو الرفض) من قبل المشرف في لوحة التحكم
export const updateReviewStatusSchema = z.object({
  id: z.string().uuid("INVALID_REVIEW_ID"),
  is_approved: z.boolean(),
})

export type UpdateReviewStatusInput = z.infer<typeof updateReviewStatusSchema>

// مخطط جلب التعليقات مع خيارات الفلترة
export const getReviewsSchema = z.object({
  includePending: z.boolean().optional(),
  productId: z.string().uuid("INVALID_PRODUCT_ID").optional(),
})

export type GetReviewsInput = z.infer<typeof getReviewsSchema>
