/**
 * @file lib/actions/types/utils.ts
 * @role Shared discriminated result contract for action queries and mutations.
 * @inputs None (types/schemas/re-exports only).
 * @outputs ActionFieldErrors, ApiSuccess, ApiFailure, ApiResult
 */
import type { ActionErrorKey } from "@/lib/actions/error-keys"

/**
 * خريطة أخطاء الحقول كما ينتجها Zod عبر `getValidationDetails`.
 * تُمرَّر إلى React Hook Form كي يظل ربط الأخطاء بمستوى الحقل يعمل.
 */
export type ActionFieldErrors = Record<string, string[]>

/** نتيجة ناجحة تحمل بيانات بالشكل `T`. */
export type ApiSuccess<T> = {
  success: true
  data: T
}

/**
 * نتيجة فاشلة: مفتاح خطأ مسجّل فقط (لا رسائل قاعدة بيانات خام)،
 * مع تفاصيل اختيارية على مستوى الحقول.
 */
export type ApiFailure = {
  success: false
  error: ActionErrorKey
  fieldErrors?: ActionFieldErrors
}

/** العقد الموحّد لكل الأكشنات والاستعلامات. */
export type ApiResult<T> = ApiSuccess<T> | ApiFailure
