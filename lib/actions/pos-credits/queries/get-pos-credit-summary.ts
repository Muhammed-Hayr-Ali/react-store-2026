// المسار: lib/actions/pos/pos-credits/queries/get-pos-credit-summary.ts
// الوظيفة: حساب ملخص الذمم مباشرة من قاعدة البيانات (المدينين، إجمالي الذمم، السقوف، المتاح، الحظر، وتجاوز السقف).

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import type { ActionResult, PosCreditSummary } from "../types"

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

export async function getPosCreditSummary(): Promise<
  ActionResult<PosCreditSummary>
> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const supabase = await createClient()

    const [creditProfilesRes, ledgerRes, settingsRes] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("profile_id, credit_limit, is_credit_blocked"),
      supabase
        .from("pos_credit_ledger")
        .select("profile_id, direction, amount"),
      getSettings().catch(() => null),
    ])

    if (creditProfilesRes.error || ledgerRes.error) {
      return { success: false, error: "GET_CREDIT_SUMMARY_ERROR" }
    }

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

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

      const hasCustomLimit =
        cp?.credit_limit !== null && cp?.credit_limit !== undefined
      const parsedCustomLimit = hasCustomLimit ? Number(cp.credit_limit) : NaN
      const creditLimit =
        hasCustomLimit && Number.isFinite(parsedCustomLimit)
          ? Math.max(0, parsedCustomLimit)
          : defaultCreditLimit

      const isCreditBlocked = Boolean(cp?.is_credit_blocked ?? false)

      if (balanceDue > 0) {
        totalDebtors += 1
        totalBalanceDue += balanceDue
      }

      totalCreditLimit += creditLimit

      const canBorrow = creditLimit > 0 && !isCreditBlocked
      totalAvailableCredit += canBorrow
        ? Math.max(0, creditLimit - Math.max(0, balanceDue))
        : 0

      if (isCreditBlocked) {
        blockedCount += 1
      }

      if (
        (creditLimit > 0 && balanceDue > creditLimit) ||
        (creditLimit === 0 && balanceDue > 0)
      ) {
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