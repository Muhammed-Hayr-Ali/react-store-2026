import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { InfoPage } from "@/components/store/info-pages/info-page"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("InfoPages.shipping")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/shipping",
  })
}

export default function ShippingPage() {
  return <InfoPage pageKey="shipping" />
}
