"use server"

/**
 * @file lib/actions/promo-banners/queries/get-promo-banners-summary.ts
 * @role Retrieves aggregate counts by effective banner status for the admin promo banners summary.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<PromoBannersSummary>>
 */

import type { ApiResult } from "@/lib/actions/types/utils"
import { PERMISSIONS, hasPermission } from "@/lib/actions/role"
import { createServerClient } from "@/lib/database/supabase/server"

export interface PromoBannersSummary {
  total: number
  active: number
  scheduled: number
  expired: number
  inactive: number
}

export async function getPromoBannersSummary(): Promise<
  ApiResult<PromoBannersSummary>
> {
  try {
    const canView = await hasPermission(
      PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD
    )
    if (!canView) {
      return {
        success: false,
        error: "PROMO_BANNERS_PERMISSION_DENIED",
      }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("promo_banners")
      .select("is_active, starts_at, ends_at")

    if (error) {
      console.error("[get-promo-banners-summary] database query failed", {
        code: error.code,
        message: error.message,
      })
      return {
        success: false,
        error: "GET_ADMIN_PROMO_BANNERS_ERROR",
      }
    }

    const now = Date.now()
    let active = 0
    let scheduled = 0
    let expired = 0
    let inactive = 0

    for (const banner of data ?? []) {
      if (!banner.is_active) {
        inactive += 1
      } else if (banner.starts_at && new Date(banner.starts_at).getTime() > now) {
        scheduled += 1
      } else if (banner.ends_at && new Date(banner.ends_at).getTime() <= now) {
        expired += 1
      } else {
        active += 1
      }
    }

    const total = (data ?? []).length

    return {
      success: true,
      data: {
        total,
        active,
        scheduled,
        expired,
        inactive,
      },
    }
  } catch {
    return {
      success: false,
      error: "UNEXPECTED_ERROR",
    }
  }
}