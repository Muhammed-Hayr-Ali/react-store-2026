// المسار: lib/actions/pos/pos-credits/queries/get-pos-credit-customers.ts
// الوظيفة: جلب قائمة الزبائن ذوي الذمم أو السجل الائتماني مع السقف والرصيد المتاح وحالة التجاوز.

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import type { ActionResult, PosCreditCustomerRow } from "../types"

const FALLBACK_DEFAULT_DEBT_LIMIT = 1000

function resolveDefaultDebtLimit(settings: Awaited<ReturnType<typeof getSettings>>): number {
  const raw =
    settings.defaultMaxDebtLimit ?? settings["credit.default_max_debt_limit"]
  const parsed = typeof raw === "number" ? raw : Number(raw)
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed
  }
  return FALLBACK_DEFAULT_DEBT_LIMIT
}

export async function getPosCreditCustomers(): Promise<
  ActionResult<PosCreditCustomerRow[]>
> {
  try {
    const canView = await hasPermission(PERMISSIONS.VIEW_POS_CREDITS_DASHBOARD)
    if (!canView) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const supabase = await createClient()

    const [profilesRes, creditProfilesRes, ledgerRes, settingsRes] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, first_name, last_name, phone, email, avatar"),
        supabase
          .from("pos_customer_credit_profiles")
          .select("profile_id, credit_limit, is_credit_blocked, notes"),
        supabase
          .from("pos_credit_ledger")
          .select("profile_id, direction, amount, created_at"),
        getSettings().catch(() => null),
      ])

    if (profilesRes.error || creditProfilesRes.error || ledgerRes.error) {
      return { success: false, error: "GET_CREDIT_CUSTOMERS_ERROR" }
    }

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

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

        const balanceDue = stats?.balance ?? 0
        const hasCustomLimit =
          cp?.credit_limit !== null && cp?.credit_limit !== undefined
        const parsedCustomLimit = hasCustomLimit ? Number(cp.credit_limit) : NaN
        const creditLimit =
          hasCustomLimit && Number.isFinite(parsedCustomLimit)
            ? Math.max(0, parsedCustomLimit)
            : defaultCreditLimit

        const isCreditBlocked = Boolean(cp?.is_credit_blocked ?? false)
        const canBorrow = creditLimit > 0 && !isCreditBlocked
        const availableCredit = canBorrow
          ? Math.max(0, creditLimit - Math.max(0, balanceDue))
          : 0
        const isOverLimit =
          (creditLimit > 0 && balanceDue > creditLimit) ||
          (creditLimit === 0 && balanceDue > 0)

        return {
          avatar: profile.avatar,
          profile_id: profile.id,
          full_name: fullName,
          phone: profile.phone,
          email: profile.email,
          balance_due: balanceDue,
          credit_limit: creditLimit,
          available_credit: availableCredit,
          is_over_limit: isOverLimit,
          is_credit_blocked: isCreditBlocked,
          notes: cp?.notes ?? null,
          last_activity_at: stats?.lastActivityAt ?? null,
        }
      })
      .filter((row) => {
        const stats = ledgerStats.get(row.profile_id)
        return (
          row.balance_due !== 0 ||
          row.credit_limit > 0 ||
          row.is_credit_blocked ||
          (stats?.count ?? 0) > 0
        )
      })
      .sort((a, b) => b.balance_due - a.balance_due)

    return { success: true, data: rows }
  } catch {
    return { success: false, error: "GET_CREDIT_CUSTOMERS_ERROR" }
  }
}