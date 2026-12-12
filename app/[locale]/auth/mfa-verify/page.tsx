/**
 * @file app/[locale]/(auth)/mfa-verify/page.tsx
 * @role Two-factor authentication challenge page to elevate session from aal1 to aal2.
 * @inputs searchParams: Promise<{ next?: string }>
 * @outputs Rendered JSX.
 */

import { Suspense } from "react"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getMfaStatus } from "@/lib/actions/mfa"
import { MfaChallengeCard } from "@/components/authentication/mfa-challenge-card"
import { MfaChallengeSkeleton } from "@/components/authentication/mfa-challenge-skeleton"

interface MfaVerifyPageProps {
  searchParams: Promise<{ next?: string }>
}

export async function generateMetadata() {
  const t = await getTranslations("MfaChallenge")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    noindex: true,
  })
}

function resolveSafeRedirect(nextParam?: string): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return APP_ROUTES.HOME
  }
  return nextParam
}

async function MfaVerifyContent({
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

export default function MfaVerifyPage({ searchParams }: MfaVerifyPageProps) {
  return (
    <Suspense fallback={<MfaChallengeSkeleton />}>
      <MfaVerifyContent searchParams={searchParams} />
    </Suspense>
  )
}