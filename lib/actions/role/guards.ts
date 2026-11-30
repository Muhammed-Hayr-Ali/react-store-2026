/**
 * @file lib/actions/role/guards.ts
 * @description Small helper that turns a permission check into an early-return
 * value for Server Actions, so every mutation can guard itself with two lines.
 *
 * RLS remains the real boundary, but these guards give a clear, translatable
 * error instead of a silent "0 rows affected" and keep defence in depth.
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
