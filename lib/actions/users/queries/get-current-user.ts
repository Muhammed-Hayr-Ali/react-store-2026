/**
 * @file lib/actions/users/queries/get-current-user.ts
 * @role Retrieves the current user's profile, role, and permissions.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<CurrentUser | null>>
 */
"use server"

import { cache } from "react"
import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { createServerClient } from "@/lib/database/supabase/server"

const currentUserSchema = z.object({
  id: z.string(),
  first_name: z.string().nullable(),
  last_name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  avatar: z.string().nullable(),
  gender: z.string().nullable(),
  status: z.string().nullable(),
  email_verified: z.boolean().nullable(),
  phone_verified: z.boolean().nullable(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  role: z.string(),
  permissions: z.array(z.string()),
})

export type CurrentUser = z.infer<typeof currentUserSchema>

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<CurrentUser | null> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

/** ترجع ملف المستخدم الحالي وصلاحياته مرة واحدة ضمن الطلب نفسه. */
export const getCurrentUser = cache(
  async (): Promise<ApiResult<CurrentUser | null>> => {
    try {
      const supabase = await createServerClient()

      const { data, error } = await supabase.rpc("get_current_user")

      if (error) {
        return fail("GET_CURRENT_USER_ERROR")
      }

      if (data === null || typeof data !== "object" || Array.isArray(data)) {
        return { success: true, data: null }
      }

      const currentUser = currentUserSchema.safeParse(data)
      if (!currentUser.success) {
        return fail("GET_CURRENT_USER_ERROR", {
          database: ["The current-user function returned invalid data."],
        })
      }

      return { success: true, data: currentUser.data }
    } catch {
      return fail("UNEXPECTED_ERROR")
    }
  }
)