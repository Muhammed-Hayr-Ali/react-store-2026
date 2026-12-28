import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"

export type PosPaymentMethod = "cash" | "credit" | "mixed"

export type PosSaleStatus =
  | "paid"
  | "partial"
  | "credit"
  | "partially_refunded"
  | "refunded"
  | "voided"

export type PosCreditPaymentMethod =
  | "cash"
  | "sham_cash"
  | "card"
  | "transfer"
  | "other"

export interface SubmitPosOrderItemInput {
  productId: string
  variantId: string | null
  quantity: number
}

export interface SubmitPosOrderInput {
  items: SubmitPosOrderItemInput[]
  paymentMethod?: PosPaymentMethod
  customerProfileId?: string | null
  paidAmount?: number
  discountAmount?: number
  notes?: string | null
}

export interface SubmitPosOrderPayload {
  saleId: string
  saleNumber: string
  totalAmount: number
  creditAmount: number
  status: PosSaleStatus
}

export type SubmitPosOrderSuccess = Extract<
  ApiResult<SubmitPosOrderPayload>,
  { success: true }
>
export type SubmitPosOrderFailure = {
  success: false
  error: ActionErrorKey
}
export type SubmitPosOrderResult = SubmitPosOrderSuccess | SubmitPosOrderFailure

export interface RecordCreditPaymentInput {
  profileId: string
  amount: number
  paymentMethod: PosCreditPaymentMethod
  referenceNote?: string | null
}

export interface RecordCreditPaymentPayload {
  ledgerId?: string
  remainingBalance: number
}

export type RecordCreditPaymentSuccess = Extract<
  ApiResult<RecordCreditPaymentPayload>,
  { success: true }
>
export type RecordCreditPaymentFailure = {
  success: false
  error: ActionErrorKey
}
export type RecordCreditPaymentResult =
  | RecordCreditPaymentSuccess
  | RecordCreditPaymentFailure

export interface PartialReturnItemInput {
  saleItemId: string
  quantity: number
}

export interface CreatePartialReturnInput {
  saleId: string
  reason?: string | null
  items: PartialReturnItemInput[]
}

export interface CreatePartialReturnPayload {
  returnId?: string
  refundAmount: number
  creditReductionAmount: number
  cashRefundAmount: number
}

export type CreatePartialReturnSuccess = Extract<
  ApiResult<CreatePartialReturnPayload>,
  { success: true }
>
export type CreatePartialReturnFailure = {
  success: false
  error: ActionErrorKey
}
export type CreatePartialReturnResult =
  | CreatePartialReturnSuccess
  | CreatePartialReturnFailure