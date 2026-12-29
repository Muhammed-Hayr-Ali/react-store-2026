import { Database, Tables } from "@/lib/database/supabase/database.types"

export type PosCreditLedgerRow = Tables<"pos_credit_ledger">
export type PosCustomerCreditProfileRow = Tables<"pos_customer_credit_profiles">
export type ProfileRow = Tables<"profiles">

// استخراج القيم المسموحة من الـ RPC / القيود بدل كتابتها يدوياً
export type PosRecordCreditPaymentArgs =
  Database["public"]["Functions"]["pos_record_credit_payment"]["Args"]

export type PosRecordCreditPaymentRpcRow =
  Database["public"]["Functions"]["pos_record_credit_payment"]["Returns"][number]

export type PosCreditPaymentMethod = NonNullable<
  PosCreditLedgerRow["payment_method"]
>
export type PosCreditDirection = PosCreditLedgerRow["direction"]
export type PosCreditEntryType = PosCreditLedgerRow["entry_type"]

export interface PosCreditCustomerRow {
  profile_id: ProfileRow["id"]
  full_name: string
  phone: ProfileRow["phone"]
  email: ProfileRow["email"]
  balance_due: number
  credit_limit: PosCustomerCreditProfileRow["credit_limit"]
  is_credit_blocked: PosCustomerCreditProfileRow["is_credit_blocked"]
  notes: PosCustomerCreditProfileRow["notes"]
  last_activity_at: PosCreditLedgerRow["created_at"] | null
}

export interface PosCreditSummary {
  totalDebtors: number
  totalBalanceDue: number
  blockedCount: number
}

export type PosCreditLedgerEntry = PosCreditLedgerRow

export interface RecordCreditPaymentPayload {
  ledgerId: PosRecordCreditPaymentRpcRow["ledger_id"]
  profileId: ProfileRow["id"]
  amountPaid: number
  remainingBalance: PosRecordCreditPaymentRpcRow["remaining_balance"]
}

export interface ActionResult<T> {
  success: boolean
  data?: T
  error?: string
}