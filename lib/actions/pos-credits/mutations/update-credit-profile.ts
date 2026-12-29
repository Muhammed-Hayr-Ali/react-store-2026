// المسار: lib/actions/pos/pos-credits/mutations/update-credit-profile.ts
// الوظيفة: إنشاء أو تحديث سقف الائتمان وحالة الحظر وملاحظات الزبون في ملف الائتمان.

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  updateCreditProfileSchema,
  type UpdateCreditProfileInput,
} from "../schemas"
import type { ActionResult } from "../types"

export async function updatePosCreditProfile(
  rawInput: UpdateCreditProfileInput
): Promise<ActionResult<{ profileId: string }>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = updateCreditProfileSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, creditLimit, isCreditBlocked, notes } = parsed.data

    const { error } = await supabase
      .from("pos_customer_credit_profiles")
      .upsert(
        {
          profile_id: profileId,
          credit_limit: creditLimit,
          is_credit_blocked: isCreditBlocked,
          notes: notes || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" }
      )

    if (error) {
      return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
    }

    revalidatePath("/dashboard")
    return { success: true, data: { profileId } }
  } catch {
    return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
  }
}