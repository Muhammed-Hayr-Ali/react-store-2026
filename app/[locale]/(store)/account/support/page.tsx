/**
 * @file app/[locale]/(store)/account/support/page.tsx
 * @role Customer support tickets route page inside the account layout.
 * @inputs None (server route).
 * @outputs Rendered JSX.
 */

import { SupportSection } from "@/components/store/account/support/support-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Support")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/account/support",
    noindex: true,
  })
}

export default function AccountSupportPage() {
  return <SupportSection />
}
