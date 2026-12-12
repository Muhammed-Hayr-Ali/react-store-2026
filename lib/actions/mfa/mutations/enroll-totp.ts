"use server"

import { z } from "zod"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { getValidationDetails } from "@/lib/actions/validation"
import type { MfaTotpEnrollmentData } from "@/lib/actions/mfa/types"

const enrollTotpSchema = z.object({
  friendly_name: z.string().trim().min(1).max(80).optional(),
})

export type EnrollTotpInput = z.infer<typeof enrollTotpSchema>

export async function enrollTotpFactor(
  input: EnrollTotpInput = {}
): Promise<ApiResult<MfaTotpEnrollmentData>> {
  const validation = enrollTotpSchema.safeParse(input)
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

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: validation.data.friendly_name ?? "Authenticator App",
  })

  if (error || !data) {
    console.error("[enroll-totp] failed", error)
    return { success: false, error: "MFA_ENROLL_ERROR" }
  }

  return {
    success: true,
    data: {
      factorId: data.id,
      friendlyName: data.friendly_name ?? null,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    },
  }
}