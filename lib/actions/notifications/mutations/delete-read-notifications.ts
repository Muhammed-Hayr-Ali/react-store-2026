"use server"

import { revalidatePath } from "next/cache"
import type { SupabaseClient } from "@supabase/supabase-js"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import type { Database } from "@/lib/database/supabase/database.types"

export async function deleteReadNotifications(): Promise<
  ApiResult<{ deleted: number }>
> {
  const supabase = (await createClient()) as unknown as SupabaseClient<Database>
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const { error, count } = await supabase
    .from("notifications")
    .delete({ count: "exact" })
    .eq("user_id", user.id)
    .eq("is_read", true)

  if (error) {
    console.error("[deleteReadNotifications] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DELETE_READ_NOTIFICATIONS_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: { deleted: count ?? 0 } }
}