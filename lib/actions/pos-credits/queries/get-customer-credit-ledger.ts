// المسار: lib/actions/pos/pos-credits/queries/get-customer-credit-ledger.ts
// الوظيفة: جلب سجل قيود دفتر الذمم الخاص بزبون محدد مرتباً من الأحدث للأقدم مع رقم الفاتورة إن وُجد.

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult, PosCreditLedgerEntry } from "../types"

export interface PosCreditLedgerEntryWithSale extends PosCreditLedgerEntry {
  sale_number?: string | null
}

export async function getCustomerCreditLedger(
  profileId: string
): Promise<ActionResult<PosCreditLedgerEntryWithSale[]>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "PERMISSION_DENIED" }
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

    const entries = data ?? []
    const saleIds = Array.from(
      new Set(
        entries
          .map((entry) => entry.sale_id)
          .filter((id): id is string => Boolean(id))
      )
    )

    if (saleIds.length === 0) {
      return { success: true, data: entries }
    }

    const { data: sales, error: salesError } = await supabase
      .from("pos_sales")
      .select("id, sale_number")
      .in("id", saleIds)

    if (salesError) {
      return { success: true, data: entries }
    }

    const saleNumberMap = new Map<string, string>(
      (sales ?? []).map((sale) => [sale.id, sale.sale_number])
    )

    const enriched: PosCreditLedgerEntryWithSale[] = entries.map((entry) => ({
      ...entry,
      sale_number: entry.sale_id
        ? (saleNumberMap.get(entry.sale_id) ?? null)
        : null,
    }))

    return { success: true, data: enriched }
  } catch {
    return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
  }
}