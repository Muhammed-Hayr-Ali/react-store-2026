import "server-only"

import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createAdminClient } from "@/lib/database/supabase/admin"
import type { Database } from "@/lib/database/supabase/database.types"

import { dispatchNotification } from "../mutations/create"
import { createNotificationSchema } from "../schemas"

const notifyAdminsSchema = createNotificationSchema.omit({ userId: true })

export type NotifyAdminsInput = z.input<typeof notifyAdminsSchema>

export interface NotifyAdminsResult {
  sentCount: number
  failedCount: number
}

const ADMIN_ROLE_NAMES = new Set(["admin", "super_admin", "manager"])
const ORDER_WATCH_PERMISSIONS = new Set([
  "VIEW_ORDERS_DASHBOARD",
  "VIEW_DASHBOARD",
])

function hasAdminAccess(
  roleName: string,
  permissions: Database["public"]["Tables"]["roles"]["Row"]["permissions"]
): boolean {
  if (ADMIN_ROLE_NAMES.has(roleName.toLowerCase())) {
    return true
  }

  if (Array.isArray(permissions)) {
    return permissions.some(
      (perm) => typeof perm === "string" && ORDER_WATCH_PERMISSIONS.has(perm)
    )
  }

  return false
}

export async function notifyAdmins(
  input: NotifyAdminsInput
): Promise<ApiResult<NotifyAdminsResult>> {
  const validation = notifyAdminsSchema.safeParse(input)
  if (!validation.success) {
    console.error("[notifyAdmins] Validation failed", {
      type: input?.type,
      titleKey: input?.titleKey,
      fieldErrors: getValidationDetails(validation.error),
    })
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    console.error("[notifyAdmins] Missing Supabase admin env")
    return { success: false, error: "MISSING_SUPABASE_ADMIN_ENV" }
  }

  const admin = createAdminClient()

  const [
    { data: roles, error: rolesError },
    { data: userRoles, error: userRolesError },
  ] = await Promise.all([
    admin.from("roles").select("id, name, permissions"),
    admin.from("user_roles").select("user_id, role_id"),
  ])

  if (rolesError || userRolesError) {
    console.error("[notifyAdmins] Failed to load roles or user_roles", {
      rolesError: rolesError
        ? { code: rolesError.code, message: rolesError.message }
        : null,
      userRolesError: userRolesError
        ? { code: userRolesError.code, message: userRolesError.message }
        : null,
    })
    return { success: false, error: "GET_USER_ROLES_ERROR" }
  }

  const eligibleRoleIds = new Set(
    (roles ?? [])
      .filter((role) => hasAdminAccess(role.name, role.permissions))
      .map((role) => role.id)
  )

  const uniqueUserIds = Array.from(
    new Set(
      (userRoles ?? [])
        .filter((row) => eligibleRoleIds.has(row.role_id))
        .map((row) => row.user_id)
        .filter(Boolean)
    )
  )

  if (uniqueUserIds.length === 0) {
    console.warn("[notifyAdmins] No eligible admin recipients found", {
      type: validation.data.type,
      titleKey: validation.data.titleKey,
    })
    return { success: true, data: { sentCount: 0, failedCount: 0 } }
  }

  const values = validation.data
  const results = await Promise.allSettled(
    uniqueUserIds.map((userId) =>
      dispatchNotification({
        userId,
        type: values.type,
        titleKey: values.titleKey,
        bodyKey: values.bodyKey ?? null,
        metadata: values.metadata ?? {},
        link: values.link ?? null,
      })
    )
  )

  let sentCount = 0
  let failedCount = 0

  results.forEach((res, index) => {
    const recipientUserId = uniqueUserIds[index]

    if (res.status === "rejected") {
      failedCount += 1
      console.error("[notifyAdmins] Dispatch rejected", {
        userId: recipientUserId,
        type: values.type,
        reason: res.reason,
      })
      return
    }

    const payload = res.value
    if (payload.success) {
      sentCount += 1
      return
    }

    failedCount += 1
    console.error("[notifyAdmins] Dispatch failed", {
      userId: recipientUserId,
      type: values.type,
      error: payload.error,
      fieldErrors: payload.fieldErrors,
    })
  })

  if (sentCount === 0 && failedCount > 0) {
    return { success: false, error: "CREATE_NOTIFICATION_ERROR" }
  }

  return {
    success: true,
    data: { sentCount, failedCount },
  }
}