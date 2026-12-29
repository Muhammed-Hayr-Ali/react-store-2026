// المسار: lib/actions/pos/pos-credits/types.ts
// الوظيفة: تعريف أنواع شاشة الذمم، السقف الائتماني، الرصيد المتاح، ونتائج العمليات المسندة إلى error-keys.

import type { Tables } from "@/lib/database/supabase/database.types"
import type { ActionErrorKey } from "@/lib/actions/error-keys"

export type PosCreditLedgerRow = Tables<"pos_credit_ledger">
export type PosCustomerCreditProfileRow = Tables<"pos_customer_credit_profiles">
export type ProfileRow = Tables<"profiles">

export type PosCreditPaymentMethod = NonNullable<
  PosCreditLedgerRow["payment_method"]
>
export type PosCreditDirection = PosCreditLedgerRow["direction"]
export type PosCreditEntryType = PosCreditLedgerRow["entry_type"]






export interface PosCreditCustomerRow {
  avatar: ProfileRow["avatar"]
  profile_id: ProfileRow["id"]
  full_name: string
  phone: ProfileRow["phone"]
  email: ProfileRow["email"]
  balance_due: number
  credit_limit: PosCustomerCreditProfileRow["credit_limit"]
  available_credit: number
  is_over_limit: boolean
  is_credit_blocked: PosCustomerCreditProfileRow["is_credit_blocked"]
  notes: PosCustomerCreditProfileRow["notes"]
  last_activity_at: PosCreditLedgerRow["created_at"] | null
}

export interface PosCreditSummary {
  totalDebtors: number
  totalBalanceDue: number
  totalCreditLimit: number
  totalAvailableCredit: number
  blockedCount: number
  overLimitCount: number
}

export type PosCreditLedgerEntry = PosCreditLedgerRow

export interface RecordCreditPaymentPayload {
  ledgerId: PosCreditLedgerRow["id"]
  profileId: ProfileRow["id"]
  amountPaid: number
  remainingBalance: number
}

export interface CreditEligibilityResult {
  allowed: boolean
  reason?:
    | "CREDIT_BLOCKED"
    | "CREDIT_LIMIT_EXCEEDED"
    | "NO_CREDIT_LIMIT"
  currentBalance: number
  creditLimit: number
  availableCredit: number
}

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: ActionErrorKey }