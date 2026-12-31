// المسار: lib/actions/pos/pos-credits/mutations/toggle-credit-block.ts
// الوظيفة: حظر أو فك حظر الائتمان للزبون مع الحفاظ على السقف الائتماني الحالي.

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import {
  toggleCreditBlockSchema,
  type ToggleCreditBlockInput,
} from "../schemas"
import type { ActionResult } from "../types"

const FALLBACK_DEFAULT_DEBT_LIMIT = 1000

function resolveDefaultDebtLimit(
  settings: Awaited<ReturnType<typeof getSettings>>
): number {
  const raw =
    settings.defaultMaxDebtLimit ?? settings["credit.default_max_debt_limit"]
  const parsed = typeof raw === "number" ? raw : Number(raw)
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed
  }
  return FALLBACK_DEFAULT_DEBT_LIMIT
}

export async function togglePosCreditBlock(
  rawInput: ToggleCreditBlockInput
): Promise<ActionResult<{ profileId: string; isCreditBlocked: boolean }>> {
  try {
    const canToggle = await hasPermission(PERMISSIONS.TOGGLE_POS_CREDIT_BLOCK)
    if (!canToggle) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const parsed = toggleCreditBlockSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, isCreditBlocked, notes } = parsed.data

    const [{ data: existing, error: selectError }, settingsRes] =
      await Promise.all([
        supabase
          .from("pos_customer_credit_profiles")
          .select("credit_limit, notes")
          .eq("profile_id", profileId)
          .maybeSingle(),
        getSettings().catch(() => null),
      ])

    if (selectError) {
      return { success: false, error: "UPDATE_CREDIT_PROFILE_ERROR" }
    }

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

    const hasCustomLimit =
      existing?.credit_limit !== null && existing?.credit_limit !== undefined
    const parsedLimit = hasCustomLimit ? Number(existing.credit_limit) : NaN
    const creditLimit =
      hasCustomLimit && Number.isFinite(parsedLimit)
        ? Math.max(0, Math.round(parsedLimit))
        : defaultCreditLimit

    const { error } = await supabase
      .from("pos_customer_credit_profiles")
      .upsert(
        {
          profile_id: profileId,
          credit_limit: creditLimit,
          is_credit_blocked: isCreditBlocked,
          notes:
            notes !== undefined ? notes || null : (existing?.notes ?? null),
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