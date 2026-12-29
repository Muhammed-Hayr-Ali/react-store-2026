// المسار: lib/actions/pos/pos-credits/queries/get-customer-credit-ledger.ts
// الوظيفة: جلب سجل قيود دفتر الذمم الخاص بزبون محدد مرتباً من الأحدث للأقدم.

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult, PosCreditLedgerEntry } from "../types"

export async function getCustomerCreditLedger(
  profileId: string
): Promise<ActionResult<PosCreditLedgerEntry[]>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const supabase = await createClient()
    const { data, error } = await supabase
      .from("pos_credit_ledger")
      .select("*")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })

    if (error) {
      return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
    }

    return { success: true, data: data ?? [] }
  } catch {
    return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
  }
}