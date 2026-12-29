"use server"

import { revalidatePath } from "next/cache"

import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  recordCreditPaymentSchema,
  type RecordCreditPaymentInput,
} from "../schemas"
import type { ActionResult, RecordCreditPaymentPayload } from "../types"
import { createClient } from "@/lib/database/supabase/server"

export async function recordPosCreditPayment(
  rawInput: RecordCreditPaymentInput
): Promise<ActionResult<RecordCreditPaymentPayload>> {
  try {
    const allowed = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!allowed) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = recordCreditPaymentSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "INVALID_INPUT",
      }
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    const { profileId, amount, paymentMethod, referenceNote } = parsed.data
    const roundedAmount = Math.round(amount)

    const { data, error } = await supabase.rpc("pos_record_credit_payment", {
      p_profile_id: profileId,
      p_amount: roundedAmount,
      p_payment_method: paymentMethod,
      p_reference_note: referenceNote ?? "",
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
        profileId,
        amountPaid: roundedAmount,
        remainingBalance: Number(row.remaining_balance ?? 0),
      },
    }
  } catch {
    return { success: false, error: "RECORD_PAYMENT_ERROR" }
  }
}