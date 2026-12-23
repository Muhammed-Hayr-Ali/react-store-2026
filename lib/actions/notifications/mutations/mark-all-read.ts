"use server"

import { revalidatePath } from "next/cache"
import type { SupabaseClient } from "@supabase/supabase-js"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import type { Database } from "@/lib/database/supabase/database.types"

import type { NotificationUpdate } from "../types"

export async function markAllNotificationsAsRead(): Promise<
  ApiResult<{ updated: boolean }>
> {
  const supabase = (await createClient()) as unknown as SupabaseClient<Database>
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const updatePayload: NotificationUpdate = { is_read: true }

  const { error } = await supabase
    .from("notifications")
    .update(updatePayload)
    .eq("user_id", user.id)
    .eq("is_read", false)

  if (error) {
    console.error("[markAllNotificationsAsRead] Database update failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "MARK_ALL_NOTIFICATIONS_READ_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: { updated: true } }
}