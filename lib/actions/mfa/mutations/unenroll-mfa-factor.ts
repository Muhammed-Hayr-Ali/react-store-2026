"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { getValidationDetails } from "@/lib/actions/validation"

const unenrollMfaSchema = z.object({
  factor_id: z.string().min(1),
})

export type UnenrollMfaFactorInput = z.infer<typeof unenrollMfaSchema>

export async function unenrollMfaFactor(
  input: UnenrollMfaFactorInput
): Promise<ApiResult<null>> {
  const validation = unenrollMfaSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const authResult = await getCurrentUser()
  if (!authResult.success || !authResult.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const supabase = await createServerClient()

  const { data: aalData, error: aalError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (aalError) {
    console.error("[unenroll-mfa-factor] aal check failed", aalError)
    return { success: false, error: "MFA_STATUS_ERROR" }
  }

  const { data: factorsData, error: factorsError } =
    await supabase.auth.mfa.listFactors()

  if (factorsError) {
    console.error("[unenroll-mfa-factor] list factors failed", factorsError)
    return { success: false, error: "MFA_STATUS_ERROR" }
  }

  // تتطلب إزالة عامل موثّق وصول الجلسة إلى aal2، أما غير المؤكد فيُحذف مباشرة
  const isVerified = factorsData.all.some(
    (factor) =>
      factor.id === validation.data.factor_id && factor.status === "verified"
  )

  if (isVerified && aalData?.currentLevel !== "aal2") {
    return { success: false, error: "AAL2_REQUIRED" }
  }

  const { error } = await supabase.auth.mfa.unenroll({
    factorId: validation.data.factor_id,
  })

  if (error) {
    console.error("[unenroll-mfa-factor] failed", error)
    return { success: false, error: "MFA_UNENROLL_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: null }
}