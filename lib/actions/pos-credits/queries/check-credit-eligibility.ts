// المسار: lib/actions/pos/pos-credits/queries/check-credit-eligibility.ts
// الوظيفة: التحقق من أهلية الزبون للائتمان بناءً على الحظر والسقف والرصيد المتاح.

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  checkCreditEligibilitySchema,
  type CheckCreditEligibilityInput,
} from "../schemas"
import type { ActionResult, CreditEligibilityResult } from "../types"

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
        error: parsed.error.issues[0]?.message ?? "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const { profileId, requestedCreditAmount } = parsed.data

    const [profileRes, ledgerRes] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("credit_limit, is_credit_blocked")
        .eq("profile_id", profileId)
        .maybeSingle(),
      supabase
        .from("pos_credit_ledger")
        .select("direction, amount")
        .eq("profile_id", profileId),
    ])

    if (profileRes.error || ledgerRes.error) {
      return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
    }

    const creditLimit = Number(profileRes.data?.credit_limit ?? 0)
    const isBlocked = Boolean(profileRes.data?.is_credit_blocked ?? false)
    const currentBalance = (ledgerRes.data ?? []).reduce(
      (sum, row) =>
        sum +
        (row.direction === "debit"
          ? Number(row.amount)
          : -Number(row.amount)),
      0
    )
    const availableCredit = Math.max(
      0,
      creditLimit - Math.max(0, currentBalance)
    )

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