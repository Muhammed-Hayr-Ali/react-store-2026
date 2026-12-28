"use server"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"
import type {
  GetPosCustomersResult,
  PosCustomerCreditSummary,
} from "../credit-types"

export async function getPosCustomersForCredit(
  search?: string
): Promise<GetPosCustomersResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    const supabase = await createServerClient()

    let query = supabase
      .from("profiles")
      .select("id, first_name, last_name, phone, email, status")
      .order("first_name", { ascending: true })
      .limit(50)

    const trimmed = search?.trim()
    if (trimmed) {
      const safe = trimmed.replace(/[%_,]/g, "")
      query = query.or(
        `first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,phone.ilike.%${safe}%,email.ilike.%${safe}%`
      )
    }

    const { data: profiles, error: profilesError } = await query
    if (profilesError) {
      return { success: false, error: "GET_PROFILES_ERROR" }
    }

    const ids = (profiles ?? []).map((p) => p.id)
    if (ids.length === 0) {
      return { success: true, data: [] }
    }

    const [{ data: creditProfiles }, { data: ledgerRows }] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("profile_id, credit_limit, is_credit_blocked")
        .in("profile_id", ids),
      supabase
        .from("pos_credit_ledger")
        .select("profile_id, direction, amount")
        .in("profile_id", ids),
    ])

    const creditMap = new Map(
      (creditProfiles ?? []).map((cp) => [cp.profile_id, cp])
    )

    const balanceMap = new Map<string, number>()
    for (const row of ledgerRows ?? []) {
      const prev = balanceMap.get(row.profile_id) ?? 0
      const delta =
        row.direction === "debit" ? Number(row.amount) : -Number(row.amount)
      balanceMap.set(row.profile_id, prev + delta)
    }

    const items: PosCustomerCreditSummary[] = (profiles ?? []).map((p) => {
      const cp = creditMap.get(p.id)
      const creditLimit = Number(cp?.credit_limit ?? 0)
      const isCreditBlocked = Boolean(cp?.is_credit_blocked)
      const currentBalance = Math.max(0, balanceMap.get(p.id) ?? 0)
      const availableCredit =
        creditLimit > 0 ? Math.max(0, creditLimit - currentBalance) : null

      const fullName =
        [p.first_name, p.last_name].filter(Boolean).join(" ").trim() ||
        p.email ||
        p.phone ||
        p.id

      return {
        profileId: p.id,
        fullName,
        phone: p.phone,
        email: p.email,
        status: p.status,
        creditLimit,
        isCreditBlocked,
        currentBalance,
        availableCredit,
      }
    })

    return { success: true, data: items }
  } catch {
    return { success: false, error: "DATABASE_ERROR" }
  }
}