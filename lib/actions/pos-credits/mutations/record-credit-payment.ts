// المسار: lib/actions/pos/pos-credits/mutations/record-credit-payment.ts
// الوظيفة: تسجيل دفعة تسديد ذمة نقدية (cash) لزبون في دفتر الذمم وإرجاع الرصيد المتبقي.

"use server"

import { revalidatePath } from "next/cache"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  recordCreditPaymentSchema,
  type RecordCreditPaymentInput,
} from "../schemas"
import type { ActionResult, RecordCreditPaymentPayload } from "../types"

export async function recordPosCreditPayment(
  rawInput: RecordCreditPaymentInput
): Promise<ActionResult<RecordCreditPaymentPayload>> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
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

    const { profileId, amount, referenceNote } = parsed.data
    const roundedAmount = Math.round(amount)

    const { data: ledgerRows, error: ledgerError } = await supabase
      .from("pos_credit_ledger")
      .select("direction, amount")
      .eq("profile_id", profileId)

    if (ledgerError) {
      return { success: false, error: "GET_CREDIT_LEDGER_ERROR" }
    }

    const currentBalance = (ledgerRows ?? []).reduce(
      (sum, row) =>
        sum +
        (row.direction === "debit"
          ? Number(row.amount)
          : -Number(row.amount)),
      0
    )

    const { data: inserted, error: insertError } = await supabase
      .from("pos_credit_ledger")
      .insert({
        profile_id: profileId,
        entry_type: "payment_credit",
        direction: "credit",
        amount: roundedAmount,
        payment_method: "cash",
        reference_note: referenceNote ?? null,
        created_by: user.id,
      })
      .select("id")
      .single()

    if (insertError || !inserted) {
      return { success: false, error: "RECORD_PAYMENT_ERROR" }
    }

    const remainingBalance = currentBalance - roundedAmount
    revalidatePath("/dashboard")

    return {
      success: true,
      data: {
        ledgerId: inserted.id,
        profileId,
        amountPaid: roundedAmount,
        remainingBalance,
      },
    }
  } catch {
    return { success: false, error: "RECORD_PAYMENT_ERROR" }
  }
}