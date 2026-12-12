/**
 * @file app/[locale]/(store)/account/account-protection/page.tsx
 * @role Account protection page displaying the user's security and protection section.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { Suspense } from "react"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { AccountProtectionSkeleton } from "@/components/store/account/account-protection/account-protection-skeleton"
import { AccountProtectionSection } from "@/components/store/account/account-protection/account-protection-section"

export async function generateMetadata() {
  const t = await getTranslations("AccountProtection")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    noindex: true,
  })
}

export default function AccountProtectionPage() {
  return (
    <Suspense fallback={<AccountProtectionSkeleton />}>
      <AccountProtectionSection />
    </Suspense>
  )
}
