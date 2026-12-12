/**
 * @file components/store/mfa-aal2-guard.tsx
 * @role Server guard rendered inside Suspense to enforce AAL2 when MFA challenge is required.
 */

import { requireAal2 } from "@/lib/actions/mfa/queries/require-aal2"
import { APP_ROUTES } from "@/lib/config/app-routes"

export async function StoreMfaAal2Guard() {
  await requireAal2({
    returnTo: APP_ROUTES.HOME,
    mfaVerifyPath: "/auth/mfa-verify",
  })

  return null
}