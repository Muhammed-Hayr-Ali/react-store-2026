import "server-only"

import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createAdminClient } from "@/lib/database/supabase/admin"

import { createNotificationSchema } from "../schemas"
import type { NotificationInsert, NotificationRow } from "../types"

export async function dispatchNotification(
  input: z.input<typeof createNotificationSchema>
): Promise<ApiResult<NotificationRow>> {
  const validation = createNotificationSchema.safeParse(input)
  if (!validation.success) {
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
    console.error("[dispatchNotification] Missing Supabase admin env")
    return { success: false, error: "MISSING_SUPABASE_ADMIN_ENV" }
  }

  const admin = createAdminClient()
  const values = validation.data

  const insertPayload: NotificationInsert = {
    user_id: values.userId,
    type: values.type,
    title_key: values.titleKey,
    body_key: values.bodyKey ?? null,
    metadata: values.metadata ?? {},
    link: values.link ?? null,
  }

  const { data, error } = await admin
    .from("notifications")
    .insert(insertPayload)
    .select(
      "id, user_id, type, title_key, body_key, metadata, link, is_read, created_at"
    )
    .single()

  if (error || !data) {
    console.error("[dispatchNotification] Database insert failed", {
      code: error?.code,
      message: error?.message,
    })
    return { success: false, error: "CREATE_NOTIFICATION_ERROR" }
  }

  return { success: true, data }
}