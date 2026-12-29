"use server"

import type { ActionResult, PosCreditSummary } from "../types"
import { getPosCreditCustomers } from "./get-pos-credit-customers"

export async function getPosCreditSummary(): Promise<
  ActionResult<PosCreditSummary>
> {
  const res = await getPosCreditCustomers()
  if (!res.success || !res.data) {
    return { success: false, error: res.error ?? "GET_CREDIT_SUMMARY_ERROR" }
  }

  const summary: PosCreditSummary = {
    totalDebtors: res.data.filter((r) => r.balance_due > 0).length,
    totalBalanceDue: res.data.reduce(
      (acc, r) => acc + Math.max(0, r.balance_due),
      0
    ),
    blockedCount: res.data.filter((r) => r.is_credit_blocked).length,
  }

  return { success: true, data: summary }
}