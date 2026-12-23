"use server"

import { revalidatePath } from "next/cache"
import type { SupabaseClient } from "@supabase/supabase-js"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"
import type { Database } from "@/lib/database/supabase/database.types"

import { notificationIdSchema } from "../schemas"
import type { NotificationUpdate } from "../types"

export async function markNotificationAsRead(
  id: string
): Promise<ApiResult<{ id: string }>> {
  const validation = notificationIdSchema.safeParse({ id })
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

  const updatePayload: NotificationUpdate = { is_read: true }

  const { data, error } = await supabase
    .from("notifications")
    .update(updatePayload)
    .eq("id", validation.data.id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[markNotificationAsRead] Database update failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "MARK_NOTIFICATION_READ_ERROR" }
  }

  if (!data) {
    return { success: false, error: "NOTIFICATION_NOT_FOUND" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: { id: data.id } }
}