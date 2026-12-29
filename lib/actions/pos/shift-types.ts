import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PosDailySummaryPayload } from "./ledger-types"

export interface ClosePosShiftInput {
  shiftDate?: string
  openingCashAmount: number
  countedCashAmount: number
  notes?: string | null
}

export interface PosShiftCloseRecord {
  id: string
  shiftDate: string
  closedAt: string
  closedByUserId: string
  openingCashAmount: number
  expectedCashAmount: number
  countedCashAmount: number
  cashDifference: number
  notes: string | null
  summary: PosDailySummaryPayload
}

export type ClosePosShiftResult =
  | Extract<ApiResult<PosShiftCloseRecord>, { success: true }>
  | { success: false; error: ActionErrorKey }

export type GetPosShiftClosesResult =
  | Extract<ApiResult<PosShiftCloseRecord[]>, { success: true }>
  | { success: false; error: ActionErrorKey }