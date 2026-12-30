/**
 * @file lib/actions/role/permission-checker.ts
 * @role Checks whether the current user has any requested permission (no RPC).
 */
"use server"

import { cache } from "react"

import { createServerClient } from "@/lib/database/supabase/server"
import { getPool } from "@/lib/database/pg"

import { normalizeRolePermissions, type AppPermission } from "./types"

/** صلاحيات المستخدم الحالي من user_roles ثم roles. */
const getCurrentPermissions = cache(async (): Promise<Set<string>> => {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Set()

  // الحساب الموقوف أو المحظور لا يملك أي صلاحية
  const { rows } = await getPool().query(
    `select r.permissions
       from user_roles ur
       join roles r on r.id = ur.role_id
       join profiles p on p.id = ur.user_id
      where ur.user_id = $1 and p.status = 'active'`,
    [user.id]
  )

  return new Set(
    rows.flatMap((row) => normalizeRolePermissions(row.permissions) ?? [])
  )
})

export const hasPermission = cache(
  async (permission: AppPermission | AppPermission[]): Promise<boolean> => {
    const wanted = Array.isArray(permission) ? permission : [permission]
    if (wanted.length === 0) return false

    try {
      const granted = await getCurrentPermissions()
      return wanted.some((p) => granted.has(p))
    } catch (error) {
      console.error("[hasPermission]", error)
      return false
    }
  }
)
