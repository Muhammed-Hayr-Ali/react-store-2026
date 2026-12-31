"use server"

/**
 * @file lib/actions/users/queries/get-customer-credit-status.ts
 * @role Checks the current (or specified) customer's credit ledger balance and free-shipping eligibility.
 */

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { FREE_SHIPPING_CREDIT_THRESHOLD } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"
import type {
  CustomerBalanceStatus,
  GetCustomerCreditStatusResult,
} from "../get-customer-credit-status.types"
import { getSettings } from "../../settings/queries/getSettings"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): GetCustomerCreditStatusResult {
  return fieldErrors
    ? { success: false, error, fieldErrors }
    : { success: false, error }
}

/** الحد من إعدادات المتجر، وعند أي فشل أو قيمة صفر FREE_SHIPPING_CREDIT_THRESHOLD. */
async function resolveCreditThreshold(): Promise<number> {
  try {
    const settings = await getSettings()
    const raw = settings["shipping.min_credit_balance_for_default_shipping"]
    const value =
      typeof raw === "number" || (typeof raw === "string" && raw.trim() !== "")
        ? Number(raw)
        : Number.NaN

    if (Number.isFinite(value) && value > 0) return value
  } catch (error) {
    console.error("[getCustomerCreditStatus] settings unavailable", error)
  }
  return FREE_SHIPPING_CREDIT_THRESHOLD
}

/**
 * يفحص سجل حركات العميل الحالي في pos_credit_ledger ويعيد حالة حسابه (دائن / مدين / متعادل)
 * وما إذا كان مؤهلاً للشحن المجاني بناءً على حد app_config.ts.
 */
export async function getCustomerCreditStatus(
  profileId?: string,
  thresholdOverride?: number
): Promise<GetCustomerCreditStatusResult> {
  try {
    const currentUserResult = await getCurrentUser()
    if (!currentUserResult.success) {
      return fail(currentUserResult.error, currentUserResult.fieldErrors)
    }

    const currentUser = currentUserResult.data
    if (!currentUser) {
      return fail("UNAUTHORIZED")
    }

    const targetProfileId = profileId?.trim() || currentUser.id
    if (!targetProfileId) {
      return fail("INVALID_PROFILE_ID" as ActionErrorKey)
    }

    const threshold =
      thresholdOverride !== undefined
        ? Math.max(0, thresholdOverride)
        : await resolveCreditThreshold()

    const supabase = await createServerClient()

    const { data: ledgerRows, error } = await supabase
      .from("pos_credit_ledger")
      .select("direction, amount")
      .eq("profile_id", targetProfileId)

    if (error) {
      return fail("CREDIT_LOOKUP_FAILED" as ActionErrorKey)
    }

    let totalDebit = 0
    let totalCredit = 0

    for (const row of ledgerRows ?? []) {
      const amount = Number(row.amount ?? 0)
      if (!Number.isFinite(amount)) continue

      if (row.direction === "debit") {
        totalDebit += amount
      } else if (row.direction === "credit") {
        totalCredit += amount
      }
    }

    const balanceDue = totalDebit - totalCredit
    const availableCredit = balanceDue < 0 ? Math.abs(balanceDue) : 0
    const status: CustomerBalanceStatus =
      balanceDue < 0 ? "credit" : balanceDue > 0 ? "debit" : "settled"

    return {
      success: true,
      data: {
        profileId: targetProfileId,
        totalDebit,
        totalCredit,
        balanceDue,
        availableCredit,
        status,
        qualifiesForFreeShipping: availableCredit >= threshold,
        freeShippingThreshold: threshold,
      },
    }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}
