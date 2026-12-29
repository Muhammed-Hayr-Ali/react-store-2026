// المسار: lib/actions/pos/pos-credits/queries/get-pos-credit-summary.ts
// الوظيفة: حساب ملخص الذمم مباشرة من قاعدة البيانات (المدينين، إجمالي الذمم، السقوف، المتاح، الحظر، وتجاوز السقف).

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult, PosCreditSummary } from "../types"

export async function getPosCreditSummary(): Promise<
  ActionResult<PosCreditSummary>
> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const supabase = await createClient()

    const [creditProfilesRes, ledgerRes] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("profile_id, credit_limit, is_credit_blocked"),
      supabase
        .from("pos_credit_ledger")
        .select("profile_id, direction, amount"),
    ])

    if (creditProfilesRes.error || ledgerRes.error) {
      return { success: false, error: "GET_CREDIT_SUMMARY_ERROR" }
    }

    const creditProfileMap = new Map(
      (creditProfilesRes.data ?? []).map((cp) => [cp.profile_id, cp])
    )

    const balanceByProfile = new Map<string, number>()
    for (const row of ledgerRes.data ?? []) {
      const amt = Number(row.amount ?? 0)
      const prev = balanceByProfile.get(row.profile_id) ?? 0
      balanceByProfile.set(
        row.profile_id,
        prev + (row.direction === "debit" ? amt : -amt)
      )
    }

    const allProfileIds = new Set<string>([
      ...creditProfileMap.keys(),
      ...balanceByProfile.keys(),
    ])

    let totalDebtors = 0
    let totalBalanceDue = 0
    let totalCreditLimit = 0
    let totalAvailableCredit = 0
    let blockedCount = 0
    let overLimitCount = 0

    for (const profileId of allProfileIds) {
      const cp = creditProfileMap.get(profileId)
      const balanceDue = balanceByProfile.get(profileId) ?? 0
      const creditLimit = Number(cp?.credit_limit ?? 0)
      const isCreditBlocked = Boolean(cp?.is_credit_blocked ?? false)

      if (balanceDue > 0) {
        totalDebtors += 1
        totalBalanceDue += balanceDue
      }

      totalCreditLimit += creditLimit
      totalAvailableCredit += Math.max(0, creditLimit - Math.max(0, balanceDue))

      if (isCreditBlocked) {
        blockedCount += 1
      }

      if (creditLimit > 0 && balanceDue > creditLimit) {
        overLimitCount += 1
      }
    }

    return {
      success: true,
      data: {
        totalDebtors,
        totalBalanceDue,
        totalCreditLimit,
        totalAvailableCredit,
        blockedCount,
        overLimitCount,
      },
    }
  } catch {
    return { success: false, error: "GET_CREDIT_SUMMARY_ERROR" }
  }
}