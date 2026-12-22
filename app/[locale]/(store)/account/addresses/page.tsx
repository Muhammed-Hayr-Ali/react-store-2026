/**
 * @file app/[locale]/(store)/account/addresses/page.tsx
 * @role Saved addresses page displaying the user's addresses section.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { AddressesSection } from "@/components/store/account/addresses/addresses-section"

export async function generateMetadata() {
  const t = await getTranslations("Addresses")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/account/addresses",
    noindex: true,
  })
}

export default function AddressesPage() {
  return <AddressesSection />
}