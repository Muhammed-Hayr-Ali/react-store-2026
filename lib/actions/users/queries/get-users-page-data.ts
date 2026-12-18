/**
 * @file lib/actions/users/queries/get-users-page-data.ts
 * @role Handles user data fetching, summary statistics calculation, and mobile detection.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<UsersPageData>>
 */
"use server"

import { headers } from "next/headers"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { getAdminUsers } from "./get-admin-users"
import type { AdminUserSummary } from "../types"

export interface UsersPageData {
  users: AdminUserSummary[]
  summary: {
    total: number
    active: number
    suspended: number
    banned: number
  }
  isMobile: boolean
}

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<UsersPageData> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function getUsersPageData(): Promise<ApiResult<UsersPageData>> {
  try {
    const result = await getAdminUsers()

    if (!result.success) {
      return fail(getActionErrorKey(result.error), result.fieldErrors)
    }

    const users = result.data

    const total = users.length
    const active = users.filter((user) => user.status === "active").length
    const suspended = users.filter((user) => user.status === "suspended").length
    const banned = users.filter((user) => user.status === "banned").length

    let userAgent = ""
    try {
      const headersList = await headers()
      userAgent = headersList.get("user-agent") || ""
    } catch {
      userAgent = ""
    }

    const isMobile =
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        userAgent
      )

    return {
      success: true,
      data: {
        users,
        summary: { total, active, suspended, banned },
        isMobile,
      },
    }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}