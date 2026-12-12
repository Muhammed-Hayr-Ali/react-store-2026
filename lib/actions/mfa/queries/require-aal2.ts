/**
 * @file lib\actions\mfa\queries\require-aal2.ts
 * @role Standalone server guard that checks session assurance level (aal1 -> aal2) and redirects to MFA verification.
 */

import { redirect } from "next/navigation"
import { createServerClient } from "@/lib/database/supabase/server"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface RequireAal2Options {
  /** المسار الحالي ليعود إليه المستخدم بعد إتمام التحقق */
  returnTo: string
  /** مسار صفحة التحقق، مثال: "/auth/mfa-verify" */
  mfaVerifyPath?: string
}

export async function requireAal2({
  returnTo,
  mfaVerifyPath = "/auth/mfa-verify",
}: RequireAal2Options): Promise<void> {
  const supabase = await createServerClient()

  const { data: aalData, error } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (error || !aalData) {
    return
  }

  const requiresMfaChallenge =
    aalData.currentLevel === "aal1" && aalData.nextLevel === "aal2"

  if (requiresMfaChallenge) {
    const safeReturnTo =
      returnTo.startsWith("/") && !returnTo.startsWith("//")
        ? returnTo
        : APP_ROUTES.HOME

    const params = new URLSearchParams({ next: safeReturnTo })
    redirect(`${mfaVerifyPath}?${params.toString()}`)
  }
}