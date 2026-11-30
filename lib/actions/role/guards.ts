/**
 * @file lib/actions/role/guards.ts
 * @role Small helper that turns a permission check into an early-return value for Server Actions, so every mutation can guard itself with two lines. RLS remains the ...
 * @inputs permissions: AppPermission | AppPermission[]
 * @outputs Promise<PermissionDenied | null>
 */
import type { ApiResult } from "@/lib/actions/types/utils"

import { hasPermission } from "./permission-checker"
import type { AppPermission } from "./types"

type PermissionDenied = Extract<ApiResult<never>, { success: false }>

/**
 * Returns `null` when the current user holds at least one of `permissions`,
 * otherwise a `PERMISSION_DENIED` failure ready to be returned from the action.
 *
 * @example
 * const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
 * if (denied) return denied
 */
export async function requirePermission(
  permissions: AppPermission | AppPermission[]
): Promise<PermissionDenied | null> {
  const allowed = await hasPermission(permissions)

  return allowed ? null : { success: false, error: "PERMISSION_DENIED" }
}
