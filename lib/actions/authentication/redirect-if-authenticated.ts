import { redirect } from "next/navigation"

import { getCurrentUser } from "@/lib/actions/users"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createServerClient } from "@/lib/database/supabase/server"

/**
 * Guest-only page guard.
 * allowPendingMfa: keeps users who still owe an AAL2 challenge on the page.
 */
export async function redirectIfAuthenticated({
  allowPendingMfa = false,
}: { allowPendingMfa?: boolean } = {}) {
  const userResult = await getCurrentUser()
  if (!userResult.success || !userResult.data) return

  if (allowPendingMfa) {
    const supabase = await createServerClient()
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (data?.currentLevel === "aal1" && data?.nextLevel === "aal2") return
  }

  redirect(APP_ROUTES.HOME)
}
