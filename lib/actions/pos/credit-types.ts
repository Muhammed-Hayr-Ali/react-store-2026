import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"

export interface PosCustomerCreditSummary {
  profileId: string
  fullName: string
  phone: string | null
  email: string | null
  avatar: string | null
  status: string
  creditLimit: number
  isCreditBlocked: boolean
  currentBalance: number
  availableCredit: number | null // null إذا لم يُحدَّد سقف رقمي (0 يعني غير مقيّد في الـ RPC الحالي)
}

export type GetPosCustomersSuccess = Extract<
  ApiResult<PosCustomerCreditSummary[]>,
  { success: true }
>
export type GetPosCustomersFailure = {
  success: false
  error: ActionErrorKey
}
export type GetPosCustomersResult =
  | GetPosCustomersSuccess
  | GetPosCustomersFailure