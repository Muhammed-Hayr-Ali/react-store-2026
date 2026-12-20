/**
 * @file lib/actions/authentication/mutations/sign-out.ts
 * @role Terminates the active user session and clears authentication cookies.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { COOKIES_KEYS } from "@/lib/config/app_config"

/**
 * تنهي جلسة المستخدم وتحذف ملف تعريف طريقة تسجيل الدخول.
 */
export async function signOut(): Promise<ApiResult<null>> {
  try {
    const supabase = await createServerClient()

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error("[signOut] Failed to terminate the session", {
        message: error.message,
      })
      return { success: false, error: "SIGN_OUT_USER_ERROR" }
    }

    const cookieStore = await cookies()
    cookieStore.delete(COOKIES_KEYS.LOGIN_METHOD)

    revalidatePath("/", "layout")

    return { success: true, data: null }
  } catch (error) {
    console.error("[signOut] Unexpected error", error)
    return { success: false, error: "SIGN_OUT_USER_ERROR" }
  }
}