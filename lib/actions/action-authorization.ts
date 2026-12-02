import "server-only"

import { createServerClient } from "@/lib/database/supabase/server"
import type { AppPermission } from "@/lib/actions/role/types"

export async function authorizeAction(
  permission: AppPermission,
  actionName: string
) {
  const supabase = await createServerClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    console.error(`[${actionName}] Authentication check failed`, {
      code: userError.code,
    })
    return { ok: false as const, reason: "AUTHORIZATION_ERROR" as const }
  }
  if (!user) return { ok: false as const, reason: "UNAUTHENTICATED" as const }

  const { data: allowed, error } = await supabase.rpc("has_permission", {
    required_permission: permission,
  })

  if (error) {
    console.error(`[${actionName}] Permission check failed`, {
      code: error.code,
    })
    return { ok: false as const, reason: "AUTHORIZATION_ERROR" as const }
  }
  if (!allowed) return { ok: false as const, reason: "PERMISSION_DENIED" as const }

  return { ok: true as const, supabase, userId: user.id }
}
