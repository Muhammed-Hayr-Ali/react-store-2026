"use server"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"
import type { Database } from "@/lib/database/supabase/database.types"

import { getNotificationsSchema } from "../schemas"
import type { NotificationsFeed } from "../types"

export async function getNotifications(
  input?: { limit?: number }
): Promise<ApiResult<NotificationsFeed>> {
  const validation = getNotificationsSchema.safeParse(input ?? {})
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = (await createClient()) as unknown as SupabaseClient<Database>
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const [{ data, error }, { count, error: countError }] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id, user_id, type, title_key, body_key, metadata, link, is_read, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(validation.data.limit),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
  ])

  if (error || countError) {
    console.error("[getNotifications] Database query failed", {
      code: error?.code ?? countError?.code,
      message: error?.message ?? countError?.message,
    })
    return { success: false, error: "FETCH_NOTIFICATIONS_ERROR" }
  }

  return {
    success: true,
    data: {
      items: data ?? [],
      unreadCount: count ?? 0,
    },
  }
}