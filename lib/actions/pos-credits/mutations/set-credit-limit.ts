// المسار: lib/actions/pos/pos-credits/mutations/set-credit-limit.ts
// الوظيفة: تحديد أو تعديل السقف الائتماني للزبون مع الحفاظ على حالة الحظر الحالية.

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { setCreditLimitSchema, type SetCreditLimitInput } from "../schemas"
import type { ActionResult } from "../types"

export async function setPosCreditLimit(
  rawInput: SetCreditLimitInput
): Promise<ActionResult<{ profileId: string; creditLimit: number }>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      console.error("[setPosCreditLimit] Forbidden access attempt")
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = setCreditLimitSchema.safeParse(rawInput)
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: issue.code,
        message: issue.message,
      }))
      console.error("[setPosCreditLimit] Validation failed:", issues)
      console.error(parsed.error)

      return {
        success: false,
        error: "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, creditLimit, notes } = parsed.data
    const normalizedLimit = Math.max(0, Math.round(creditLimit))

    const { data: existing, error: selectError } = await supabase
      .from("pos_customer_credit_profiles")
      .select("is_credit_blocked, notes")
      .eq("profile_id", profileId)
      .maybeSingle()

    if (selectError) {
      console.error("[setPosCreditLimit] Failed to load existing profile:", {
        profileId,
        message: selectError.message,
        code: selectError.code,
      })
      console.error(selectError)
    }

    const { error } = await supabase
      .from("pos_customer_credit_profiles")
      .upsert(
        {
          profile_id: profileId,
          credit_limit: normalizedLimit,
          is_credit_blocked: existing?.is_credit_blocked ?? false,
          notes:
            notes !== undefined ? notes || null : (existing?.notes ?? null),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" }
      )

    if (error) {
      console.error("[setPosCreditLimit] Upsert error:", {
        profileId,
        creditLimit: normalizedLimit,
        message: error.message,
        code: error.code,
      })
      console.error(error)
      return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
    }

    revalidatePath("/dashboard")
    return {
      success: true,
      data: { profileId, creditLimit: normalizedLimit },
    }
  } catch (err) {
    console.error("[setPosCreditLimit] Unexpected error:", err)
    console.error(err)
    return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
  }
}