// المسار: lib/actions/pos/pos-credits/queries/check-credit-eligibility.ts
// الوظيفة: التحقق من أهلية الزبون للائتمان بناءً على الحظر والسقف والرصيد المتاح.

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import {
  checkCreditEligibilitySchema,
  type CheckCreditEligibilityInput,
} from "../schemas"
import type { ActionResult, CreditEligibilityResult } from "../types"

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

export async function checkPosCreditEligibility(
  rawInput: CheckCreditEligibilityInput
): Promise<ActionResult<CreditEligibilityResult>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = checkCreditEligibilitySchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, requestedCreditAmount } = parsed.data

    const [profileRes, ledgerRes, settingsRes] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("credit_limit, is_credit_blocked")
        .eq("profile_id", profileId)
        .maybeSingle(),
      supabase
        .from("pos_credit_ledger")
        .select("direction, amount")
        .eq("profile_id", profileId),
      getSettings().catch(() => null),
    ])

    if (profileRes.error || ledgerRes.error) {
      return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
    }

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

    const profile = profileRes.data
    const hasCustomLimit =
      profile?.credit_limit !== null && profile?.credit_limit !== undefined
    const parsedCustomLimit = hasCustomLimit
      ? Number(profile.credit_limit)
      : NaN
    const creditLimit =
      hasCustomLimit && Number.isFinite(parsedCustomLimit)
        ? Math.max(0, parsedCustomLimit)
        : defaultCreditLimit

    const isBlocked = Boolean(profile?.is_credit_blocked ?? false)
    const currentBalance = (ledgerRes.data ?? []).reduce(
      (sum, row) =>
        sum +
        (row.direction === "debit"
          ? Number(row.amount)
          : -Number(row.amount)),
      0
    )
    const availableCredit =
      creditLimit > 0 && !isBlocked
        ? Math.max(0, creditLimit - Math.max(0, currentBalance))
        : 0

    if (isBlocked) {
      return {
        success: true,
        data: {
          allowed: false,
          reason: "CREDIT_BLOCKED",
          currentBalance,
          creditLimit,
          availableCredit,
        },
      }
    }

    if (requestedCreditAmount > 0 && creditLimit <= 0) {
      return {
        success: true,
        data: {
          allowed: false,
          reason: "NO_CREDIT_LIMIT",
          currentBalance,
          creditLimit,
          availableCredit,
        },
      }
    }

    if (requestedCreditAmount > availableCredit) {
      return {
        success: true,
        data: {
          allowed: false,
          reason: "CREDIT_LIMIT_EXCEEDED",
          currentBalance,
          creditLimit,
          availableCredit,
        },
      }
    }

    return {
      success: true,
      data: {
        allowed: true,
        currentBalance,
        creditLimit,
        availableCredit,
      },
    }
  } catch {
    return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
  }
}