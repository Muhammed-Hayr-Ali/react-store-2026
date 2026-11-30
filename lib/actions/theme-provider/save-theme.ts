/**
 * @file lib/actions/theme-provider/save-theme.ts
 * @role Implements saveTheme (theme-provider domain).
 * @inputs input: unknown
 * @outputs Promise<ApiResult<ThemeValue>>
 */
"use server"

import { cookies } from "next/headers"

import type { ApiResult } from "@/lib/actions/types/utils"
import { COOKIES_KEYS } from "@/lib/config/app_config"

import { getValidationDetails } from "../validation"
import { saveThemeSchema, type ThemeValue } from "./schemas"

export async function saveTheme(input: unknown): Promise<ApiResult<ThemeValue>> {
  const validation = saveThemeSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { theme } = validation.data

  try {
    const cookieStore = await cookies()
    cookieStore.set(COOKIES_KEYS.APP_THEME, theme, {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 365,
    })

    return { success: true, data: theme }
  } catch (error) {
    console.error("[saveTheme] Failed to persist the theme cookie", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}
