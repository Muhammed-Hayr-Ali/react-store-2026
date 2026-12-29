"use server"

import { revalidatePath } from "next/cache"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult, RecordCreditPaymentPayload } from "../types"
import { createClient } from "@/lib/database/supabase/server"

export interface RecordSaleOverpaymentCreditInput {
  profileId: string
  saleId: string
  overpaymentAmount: number
  paymentMethod?: "cash" | "sham_cash" | "card" | "transfer" | "other"
  referenceNote?: string | null
}

export async function recordPosSaleOverpaymentCredit(
  input: RecordSaleOverpaymentCreditInput
): Promise<ActionResult<RecordCreditPaymentPayload>> {
  try {
    const allowed = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!allowed) {
      return { success: false, error: "FORBIDDEN" }
    }

    const amount = Math.round(Number(input.overpaymentAmount))
    if (!input.profileId || !input.saleId || !Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: "INVALID_OVERPAYMENT_AMOUNT" }
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    const { data, error } = await supabase.rpc("pos_record_sale_overpayment_credit", {
      p_profile_id: input.profileId,
      p_sale_id: input.saleId,
      p_overpayment_amount: amount,
      p_payment_method: input.paymentMethod ?? "cash",
      p_reference_note: input.referenceNote ?? "",
      p_created_by: user.id,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    const row = Array.isArray(data) ? data[0] : data
    if (!row) {
      return { success: false, error: "EMPTY_RPC_RESULT" }
    }

    revalidatePath("/dashboard")

    return {
      success: true,
      data: {
        ledgerId: row.ledger_id,
        profileId: input.profileId,
        amountPaid: amount,
        remainingBalance: Number(row.remaining_balance ?? 0),
      },
    }
  } catch {
    return { success: false, error: "RECORD_OVERPAYMENT_CREDIT_ERROR" }
  }
}