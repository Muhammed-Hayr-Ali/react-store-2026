"use server"

import { hasPermission } from "@/lib/actions/role/permission-checker"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import { getPool } from "@/lib/database/pg"
import type { GetPosCustomersResult } from "../credit-types"

const FALLBACK_DEFAULT_DEBT_LIMIT = 1000

function resolveDefaultDebtLimit(
  settings: Awaited<ReturnType<typeof getSettings>>
): number {
  const raw =
    settings.defaultMaxDebtLimit ?? settings["credit.default_max_debt_limit"]
  const parsed = typeof raw === "number" ? raw : Number(raw)
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed
  }
  return FALLBACK_DEFAULT_DEBT_LIMIT
}

/** الزبائن مع دين كل منهم. الرصيد السالب يعني أن للزبون رصيداً عندنا. */
export async function getPosCustomersForCredit(
  search?: string
): Promise<GetPosCustomersResult> {
  try {
    const canView = await hasPermission([
      PERMISSIONS.CREATE_POS_SALE,
      PERMISSIONS.READ_POS_CREDITS,
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canView) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const term = (search?.trim() ?? "").replace(/[\\%_]/g, "\\$&")

    const [{ rows }, settingsRes] = await Promise.all([
      getPool().query(
        `select p.id, p.first_name, p.last_name, p.phone, p.email, p.avatar, p.status,
                c.credit_limit as custom_credit_limit,
                coalesce(c.is_credit_blocked, false) as is_credit_blocked,
                coalesce((
                  select sum(case when l.direction = 'debit' then l.amount else -l.amount end)
                    from pos_credit_ledger l where l.profile_id = p.id
                ), 0) as balance
           from profiles p
           left join pos_customer_credit_profiles c on c.profile_id = p.id
          where $1 = ''
             or concat_ws(' ', p.first_name, p.last_name) ilike '%' || $1 || '%'
             or p.phone ilike '%' || $1 || '%'
             or p.email ilike '%' || $1 || '%'
          order by p.first_name nulls last, p.id
          limit 50`,
        [term]
      ),
      getSettings().catch(() => null),
    ])

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

    return {
      success: true,
      data: rows.map((row) => {
        const hasCustomLimit =
          row.custom_credit_limit !== null &&
          row.custom_credit_limit !== undefined
        const parsedCustomLimit = hasCustomLimit
          ? Number(row.custom_credit_limit)
          : NaN
        const creditLimit =
          hasCustomLimit && Number.isFinite(parsedCustomLimit)
            ? Math.max(0, parsedCustomLimit)
            : defaultCreditLimit

        const currentBalance = Number(row.balance)
        const isCreditBlocked = Boolean(row.is_credit_blocked)
        const canBorrow = creditLimit > 0 && !isCreditBlocked

        return {
          profileId: row.id,
          fullName:
            [row.first_name, row.last_name].filter(Boolean).join(" ").trim() ||
            row.email ||
            row.phone ||
            row.id,
          phone: row.phone,
          email: row.email,
          avatar: row.avatar ?? null,
          status: row.status,
          creditLimit,
          isCreditBlocked,
          currentBalance,
          // الحد 0 أو الحظر يعني أن الاقتراض غير متاح
          availableCredit: canBorrow
            ? Math.max(0, creditLimit - Math.max(0, currentBalance))
            : 0,
        }
      }),
    }
  } catch (error) {
    console.error("[POS][getPosCustomersForCredit]", error)
    return { success: false, error: "DATABASE_ERROR" }
  }
}