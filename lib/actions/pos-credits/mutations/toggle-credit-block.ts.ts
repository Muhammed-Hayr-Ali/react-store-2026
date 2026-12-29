// المسار: lib/actions/pos/pos-credits/mutations/toggle-credit-block.ts
// الوظيفة: حظر أو فك حظر الائتمان للزبون مع الحفاظ على السقف الائتماني الحالي.

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  toggleCreditBlockSchema,
  type ToggleCreditBlockInput,
} from "../schemas"
import type { ActionResult } from "../types"

export async function togglePosCreditBlock(
  rawInput: ToggleCreditBlockInput
): Promise<ActionResult<{ profileId: string; isCreditBlocked: boolean }>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = toggleCreditBlockSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, isCreditBlocked, notes } = parsed.data

    const { data: existing } = await supabase
      .from("pos_customer_credit_profiles")
      .select("credit_limit, notes")
      .eq("profile_id", profileId)
      .maybeSingle()

    const { error } = await supabase
      .from("pos_customer_credit_profiles")
      .upsert(
        {
          profile_id: profileId,
          credit_limit: Number(existing?.credit_limit ?? 0),
          is_credit_blocked: isCreditBlocked,
          notes: notes !== undefined ? notes || null : (existing?.notes ?? null),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" }
      )

    if (error) {
      return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
    }

    revalidatePath("/dashboard")
    return { success: true, data: { profileId, isCreditBlocked } }
  } catch {
    return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
  }
}