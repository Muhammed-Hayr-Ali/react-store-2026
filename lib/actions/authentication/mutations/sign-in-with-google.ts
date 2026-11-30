/**
 * @file lib/actions/authentication/mutations/sign-in-with-google.ts
 * @role Initiates Google OAuth authentication flow.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<AuthSignInResult> >
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { APP_ROUTES } from "@/lib/config/app-routes"

import type { ApiResult, AuthSignInResult } from "../types"

/**
 * تبدأ تسجيل الدخول عبر Google OAuth.
 */
export async function signInWithGoogle(): Promise<
  ApiResult<AuthSignInResult>
> {
  const supabase = await createServerClient()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  const callbackUrl = new URL(APP_ROUTES.AUTH.CALLBACK, appUrl).toString()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  })

  if (error || !data?.url) {
    return {
      success: false,
      error: "SIGN_IN_GOOGLE_ERROR",
      fieldErrors: error ? { oauth: [error.message] } : undefined,
    }
  }

  return {
    success: true,
    data: { url: data.url },
  }
}
