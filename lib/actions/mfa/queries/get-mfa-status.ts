"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import type {
  MfaAssuranceStatus,
  MfaFactorSummary,
} from "@/lib/actions/mfa/types"

export interface MfaStatusPayload {
  assurance: MfaAssuranceStatus
  factors: MfaFactorSummary[]
}

export async function getMfaStatus(): Promise<ApiResult<MfaStatusPayload>> {
  const authResult = await getCurrentUser()
  if (!authResult.success || !authResult.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const supabase = await createServerClient()

  const [{ data: aalData, error: aalError }, { data: factorsData, error: factorsError }] =
    await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ])

  if (aalError || factorsError) {
    console.error("[get-mfa-status] failed", { aalError, factorsError })
    return { success: false, error: "MFA_STATUS_ERROR" }
  }

  // totp و phone تحويان العوامل المؤكدة فقط، أما all فتشمل غير المؤكدة أيضاً
  const allFactors = factorsData?.all ?? []

  const factors: MfaFactorSummary[] = allFactors.map((factor) => ({
    id: factor.id,
    friendlyName: factor.friendly_name ?? null,
    factorType: factor.factor_type,
    status: factor.status,
    createdAt: factor.created_at,
  }))

  const currentLevel = aalData?.currentLevel ?? null
  const nextLevel = aalData?.nextLevel ?? null

  return {
    success: true,
    data: {
      assurance: {
        currentLevel,
        nextLevel,
        requiresMfaChallenge:
          currentLevel === "aal1" && nextLevel === "aal2",
      },
      factors,
    },
  }
}