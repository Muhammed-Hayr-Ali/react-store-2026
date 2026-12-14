/**
 * @file components/authentication/mfa-verify/mfa-verify-section.tsx
 * @role Server section: session guard, header and content.
 */

import { redirect } from "next/navigation"

import { resolveSafeRedirect } from "@/lib/actions/authentication/safe-redirect"
import { getMfaStatus } from "@/lib/actions/mfa"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { MfaChallengeCard } from "./mfa-challenge-card"

export async function MfaVerifySection({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const [{ next }, statusResult] = await Promise.all([
    searchParams,
    getMfaStatus(),
  ])

  const redirectTo = resolveSafeRedirect(next)

  if (!statusResult.success) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  if (!statusResult.data) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  const verifiedFactors = statusResult.data.factors.filter(
    (factor) => factor.status === "verified"
  )

  // إذا كانت الجلسة محققة مسبقاً (aal2) أو لا يتطلب الحساب تحدي MFA، انتقل مباشرة
  if (
    !statusResult.data.assurance.requiresMfaChallenge ||
    verifiedFactors.length === 0
  ) {
    redirect(redirectTo)
  }

  return (
    <MfaChallengeCard
      factors={verifiedFactors}
      redirectTo={redirectTo}
    />
  )
}
