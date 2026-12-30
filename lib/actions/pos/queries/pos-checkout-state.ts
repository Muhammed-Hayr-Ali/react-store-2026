import type { PosPaymentMethod } from "@/lib/actions/pos/sales-types"
import type { PosCustomerCreditSummary } from "@/lib/actions/pos/credit-types"

export interface CheckoutPaymentState {
  paymentMethod: PosPaymentMethod
  customer: PosCustomerCreditSummary | null
  paidAmount: number
  discountAmount: number
  notes: string
}

export interface CheckoutValidationResult {
  valid: boolean
  creditAmount: number
  overpaymentAmount: number
  blockingReason?:
    | "POS_CUSTOMER_REQUIRED_FOR_CREDIT"
    | "POS_CUSTOMER_CREDIT_BLOCKED"
    | "POS_CREDIT_LIMIT_EXCEEDED"
    | "POS_VALIDATION_ERROR"
}

export function computeCreditAmount(
  totalAmount: number,
  paymentMethod: PosPaymentMethod,
  paidAmount: number
): number {
  const safeTotal = Math.max(0, Math.round(totalAmount))
  const safePaid = Math.max(0, Math.round(paidAmount))

  if (paymentMethod === "cash") return 0
  if (paymentMethod === "credit") return safeTotal
  return Math.max(0, safeTotal - safePaid)
}

export function computeOverpaymentAmount(
  totalAmount: number,
  paymentMethod: PosPaymentMethod,
  paidAmount: number
): number {
  if (paymentMethod !== "mixed") return 0
  const safeTotal = Math.max(0, Math.round(totalAmount))
  const safePaid = Math.max(0, Math.round(paidAmount))
  return Math.max(0, safePaid - safeTotal)
}

export function validateCheckoutPayment(
  totalAmount: number,
  state: CheckoutPaymentState
): CheckoutValidationResult {
  const safeTotal = Math.max(0, Math.round(totalAmount))
  const discount = Math.max(0, Math.round(state.discountAmount))
  const netTotal = Math.max(0, safeTotal - discount)
  const paid = Math.max(0, Math.round(state.paidAmount))
  const creditAmount = computeCreditAmount(netTotal, state.paymentMethod, paid)
  const overpaymentAmount = computeOverpaymentAmount(
    netTotal,
    state.paymentMethod,
    paid
  )

  if (creditAmount > 0) {
    if (!state.customer) {
      return {
        valid: false,
        creditAmount,
        overpaymentAmount,
        blockingReason: "POS_CUSTOMER_REQUIRED_FOR_CREDIT",
      }
    }

    if (state.customer.isCreditBlocked) {
      return {
        valid: false,
        creditAmount,
        overpaymentAmount,
        blockingReason: "POS_CUSTOMER_CREDIT_BLOCKED",
      }
    }

    // الرصيد السالب (رصيد للزبون) يزيد المتاح، مثل فحص الخادم
    if (
      state.customer.creditLimit > 0 &&
      state.customer.currentBalance + creditAmount > state.customer.creditLimit
    ) {
      return {
        valid: false,
        creditAmount,
        overpaymentAmount,
        blockingReason: "POS_CREDIT_LIMIT_EXCEEDED",
      }
    }
  }

  return { valid: true, creditAmount, overpaymentAmount }
}