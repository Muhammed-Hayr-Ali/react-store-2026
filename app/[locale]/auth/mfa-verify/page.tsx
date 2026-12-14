/**
 * @file app/[locale]/auth/mfa-verify/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { MfaVerifySection } from "@/components/authentication/mfa-verify/mfa-verify-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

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

export default function MfaVerifyPage({ searchParams }: MfaVerifyPageProps) {
  return <MfaVerifySection searchParams={searchParams} />
}
