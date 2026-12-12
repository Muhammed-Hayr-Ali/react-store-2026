"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { getValidationDetails } from "@/lib/actions/validation"

const verifyMfaSchema = z.object({
  factor_id: z.string().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "INVALID_OTP_CODE"),
})

export type VerifyMfaCodeInput = z.infer<typeof verifyMfaSchema>

export async function verifyMfaCode(
  input: VerifyMfaCodeInput
): Promise<ApiResult<null>> {
  const validation = verifyMfaSchema.safeParse(input)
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

  const { data: challengeData, error: challengeError } =
    await supabase.auth.mfa.challenge({
      factorId: validation.data.factor_id,
    })

  if (challengeError || !challengeData) {
    console.error("[verify-mfa-code] challenge failed", challengeError)
    return { success: false, error: "MFA_CHALLENGE_ERROR" }
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId: validation.data.factor_id,
    challengeId: challengeData.id,
    code: validation.data.code,
  })

  if (verifyError) {
    console.error("[verify-mfa-code] verify failed", verifyError)
    return { success: false, error: "MFA_VERIFY_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: null }
}