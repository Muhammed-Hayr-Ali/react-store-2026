"use server"

import { revalidatePath } from "next/cache"

import { hasPermission } from "@/lib/actions/role/permission-checker"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"
 import type { PosDailySummaryPayload } from "../ledger-types"
import { getPosDailySummary } from "../queries/ledger"
import type {
  ClosePosShiftInput,
  ClosePosShiftResult,
  GetPosShiftClosesResult,
  PosShiftCloseRecord,
} from "../shift-types"
import { Database, Json } from "@/lib/database/supabase/database.types"

type ShiftCloseInsert = Database["public"]["Tables"]["pos_shift_closes"]["Insert"]

function normalizeDate(dateIso?: string): string | null {
  const value = dateIso?.trim() || new Date().toISOString().slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null
  }
  return Math.round(value)
}

function toJsonSnapshot(summary: PosDailySummaryPayload): NonNullable<Json> {
  return JSON.parse(JSON.stringify(summary)) as NonNullable<Json>
}

function parseSummarySnapshot(
  snapshot: Json | null | undefined,
  fallback: PosDailySummaryPayload
): PosDailySummaryPayload {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return fallback
  }

  const raw = snapshot as Record<string, unknown>
  if (typeof raw.date !== "string" || typeof raw.salesCount !== "number") {
    return fallback
  }

  return snapshot as unknown as PosDailySummaryPayload
}

export async function closePosShift(
  input: ClosePosShiftInput
): Promise<ClosePosShiftResult> {
  try {
    const canClose = await hasPermission([
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canClose) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const shiftDate = normalizeDate(input.shiftDate)
    if (!shiftDate) {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const openingCashAmount = parseNonNegativeInt(input.openingCashAmount)
    const countedCashAmount = parseNonNegativeInt(input.countedCashAmount)

    if (openingCashAmount === null || countedCashAmount === null) {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    // إغلاق واحد فقط لكل يوم
    const { data: existing, error: existingError } = await supabase
      .from("pos_shift_closes")
      .select("id")
      .eq("shift_date", shiftDate)
      .limit(1)

    if (existingError) {
      return { success: false, error: "DATABASE_ERROR" }
    }
    if (existing.length > 0) {
      return { success: false, error: "SHIFT_ALREADY_CLOSED" }
    }

    const summaryRes = await getPosDailySummary(shiftDate)
    if (!summaryRes.success) {
      return { success: false, error: summaryRes.error }
    }

    const summary = summaryRes.data
    const expectedCashAmount = openingCashAmount + summary.netCashDrawerMovement
    const cashDifference = countedCashAmount - expectedCashAmount

    const payload: ShiftCloseInsert = {
      shift_date: shiftDate,
      closed_by_user_id: user.id,
      opening_cash_amount: openingCashAmount,
      expected_cash_amount: expectedCashAmount,
      counted_cash_amount: countedCashAmount,
      cash_difference: cashDifference,
      notes: input.notes?.trim() || null,
      summary_snapshot: toJsonSnapshot(summary),
    }

    const { data, error } = await supabase
      .from("pos_shift_closes")
      .insert(payload)
      .select(
        "id, shift_date, closed_at, closed_by_user_id, opening_cash_amount, expected_cash_amount, counted_cash_amount, cash_difference, notes, summary_snapshot"
      )
      .single()

    // 23505: طلبان متزامنان، والقيد الفريد رفض الثاني
    if (error?.code === "23505") {
      return { success: false, error: "SHIFT_ALREADY_CLOSED" }
    }

    if (error || !data) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    revalidatePath("/", "layout")

    const record: PosShiftCloseRecord = {
      id: data.id,
      shiftDate: data.shift_date,
      closedAt: data.closed_at,
      closedByUserId: data.closed_by_user_id,
      openingCashAmount: Number(data.opening_cash_amount ?? 0),
      expectedCashAmount: Number(data.expected_cash_amount ?? 0),
      countedCashAmount: Number(data.counted_cash_amount ?? 0),
      cashDifference: Number(data.cash_difference ?? 0),
      notes: data.notes,
      summary: parseSummarySnapshot(data.summary_snapshot, summary),
    }

    return { success: true, data: record }
  } catch {
    return { success: false, error: "DATABASE_ERROR" }
  }
}

export async function getPosShiftCloses(
  limit = 20
): Promise<GetPosShiftClosesResult> {
  try {
    const canViewCloses = await hasPermission([
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canViewCloses) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)))
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("pos_shift_closes")
      .select(
        "id, shift_date, closed_at, closed_by_user_id, opening_cash_amount, expected_cash_amount, counted_cash_amount, cash_difference, notes, summary_snapshot"
      )
      .order("closed_at", { ascending: false })
      .limit(safeLimit)

    if (error) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    const emptySummary: PosDailySummaryPayload = {
      date: "",
      salesCount: 0,
      grossSalesAmount: 0,
      discountAmount: 0,
      netSalesAmount: 0,
      cashSalesCollected: 0,
      creditSalesCreated: 0,
      creditPaymentsCollected: 0,
      returnsTotalAmount: 0,
      cashRefundsIssued: 0,
      creditReductionsFromReturns: 0,
      netCashDrawerMovement: 0,
    }

    const records: PosShiftCloseRecord[] = (data ?? []).map((row) => ({
      id: row.id,
      shiftDate: row.shift_date,
      closedAt: row.closed_at,
      closedByUserId: row.closed_by_user_id,
      openingCashAmount: Number(row.opening_cash_amount ?? 0),
      expectedCashAmount: Number(row.expected_cash_amount ?? 0),
      countedCashAmount: Number(row.counted_cash_amount ?? 0),
      cashDifference: Number(row.cash_difference ?? 0),
      notes: row.notes,
      summary: parseSummarySnapshot(row.summary_snapshot, emptySummary),
    }))

    return { success: true, data: records }
  } catch {
    return { success: false, error: "DATABASE_ERROR" }
  }
}
