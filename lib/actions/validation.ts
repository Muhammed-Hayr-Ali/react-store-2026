/**
 * @file lib/actions/validation.ts
 * @role تنسيق تفاصيل أخطاء التحقق الناتجة عن مخططات الإدخال.
 * @inputs error: ZodError
 * @outputs ActionFieldErrors
 */
import type { ZodError } from "zod"

import type { ActionFieldErrors } from "@/lib/actions/types/utils"

/**
 * تحوّل أخطاء التحقق إلى خريطة أخطاء حقول مناسبة لنتائج الأكشن.
 */
export function getValidationDetails(error: ZodError): ActionFieldErrors {
  const fieldErrors: ActionFieldErrors = {}

  for (const issue of error.issues) {
    const path = issue.path.join(".") || "input"
    fieldErrors[path] ??= []
    fieldErrors[path].push(issue.message)
  }

  return fieldErrors
}
