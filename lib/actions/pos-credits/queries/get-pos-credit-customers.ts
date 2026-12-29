"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult, PosCreditCustomerRow } from "../types"

export async function getPosCreditCustomers(): Promise<
  ActionResult<PosCreditCustomerRow[]>
> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const supabase = await createClient()

    const [profilesRes, creditProfilesRes, ledgerRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, first_name, last_name, phone, email"),
      supabase
        .from("pos_customer_credit_profiles")
        .select("profile_id, credit_limit, is_credit_blocked, notes"),
      supabase
        .from("pos_credit_ledger")
        .select("profile_id, direction, amount, created_at"),
    ])

    if (profilesRes.error) {
      return { success: false, error: profilesRes.error.message }
    }
    if (creditProfilesRes.error) {
      return { success: false, error: creditProfilesRes.error.message }
    }
    if (ledgerRes.error) {
      return { success: false, error: ledgerRes.error.message }
    }

    const creditProfileMap = new Map(
      (creditProfilesRes.data ?? []).map((cp) => [cp.profile_id, cp])
    )

    const ledgerStats = new Map<
      string,
      { balance: number; lastActivityAt: string | null; count: number }
    >()

    for (const row of ledgerRes.data ?? []) {
      const current = ledgerStats.get(row.profile_id) ?? {
        balance: 0,
        lastActivityAt: null,
        count: 0,
      }
      const amt = Number(row.amount ?? 0)
      // موجب = ذمة مستحقة على الزبون، سالب = رصيد دائن لصالح الزبون
      current.balance += row.direction === "debit" ? amt : -amt
      current.count += 1

      if (
        !current.lastActivityAt ||
        Date.parse(row.created_at) > Date.parse(current.lastActivityAt)
      ) {
        current.lastActivityAt = row.created_at
      }
      ledgerStats.set(row.profile_id, current)
    }

    const rows: PosCreditCustomerRow[] = (profilesRes.data ?? [])
      .map((profile) => {
        const cp = creditProfileMap.get(profile.id)
        const stats = ledgerStats.get(profile.id)
        const fullName =
          [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
          profile.phone ||
          profile.email ||
          profile.id

        return {
          profile_id: profile.id,
          full_name: fullName,
          phone: profile.phone,
          email: profile.email,
          balance_due: stats?.balance ?? 0,
          credit_limit: Number(cp?.credit_limit ?? 0),
          is_credit_blocked: Boolean(cp?.is_credit_blocked ?? false),
          notes: cp?.notes ?? null,
          last_activity_at: stats?.lastActivityAt ?? null,
        }
      })
      .filter((row) => {
        const stats = ledgerStats.get(row.profile_id)
        return (
          row.balance_due !== 0 ||
          row.credit_limit > 0 ||
          (stats?.count ?? 0) > 0
        )
      })
      .sort((a, b) => b.balance_due - a.balance_due)

    return { success: true, data: rows }
  } catch {
    return { success: false, error: "GET_CREDIT_CUSTOMERS_ERROR" }
  }
}