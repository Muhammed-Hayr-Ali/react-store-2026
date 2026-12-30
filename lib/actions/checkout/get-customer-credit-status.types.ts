/**
 * @file lib/actions/checkout/get-customer-credit-status.types.ts
 * @role Defines customer credit status types and API result wrappers (checkout domain).
 * @inputs None (types/re-exports only).
 * @outputs CustomerBalanceStatus, CustomerCreditStatusPayload, GetCustomerCreditStatusSuccess, GetCustomerCreditStatusFailure, GetCustomerCreditStatusResult
 */
import type { ApiResult } from "@/lib/actions/types/utils"
import type { Database } from "@/lib/database/supabase/database.types"

export type CreditLedgerDirection =
  Database["public"]["Tables"]["pos_credit_ledger"]["Row"]["direction"]

export type CustomerBalanceStatus = "credit" | "debit" | "settled"

export interface CustomerCreditStatusPayload {
  profileId: string
  /** إجمالي المدين (الديون المسجلة على العميل) */
  totalDebit: number
  /** إجمالي الدائن (الدفعات والمرتجعات لصالح العميل) */
  totalCredit: number
  /**
   * صافي الرصيد:
   * - موجب (> 0): العميل مدين (عليه دين)
   * - سالب (< 0): العميل دائن (له رصيد لدينا)
   * - صفر (0): متعادل
   */
  balanceDue: number
  /** قيمة الرصيد الدائن المتاح للعميل لدينا (0 إذا لم يكن دائناً) */
  availableCredit: number
  status: CustomerBalanceStatus
  /** هل يملك العميل رصيداً دائناً كافياً للحصول على شحن مجاني؟ */
  qualifiesForFreeShipping: boolean
  /** حد الشحن المجاني المستخدم من app_config.ts */
  freeShippingThreshold: number
}

export type GetCustomerCreditStatusSuccess = Extract<
  ApiResult<CustomerCreditStatusPayload>,
  { success: true }
>

export type GetCustomerCreditStatusFailure = Extract<
  ApiResult<CustomerCreditStatusPayload>,
  { success: false }
>

export type GetCustomerCreditStatusResult =
  | GetCustomerCreditStatusSuccess
  | GetCustomerCreditStatusFailure