import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { InfoPage } from "@/components/store/info-pages/info-page"
import { createMetadata } from "@/lib/config/metadata_generator"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("InfoPages.privacy")
  return createMetadata({ title: t("title"), description: t("intro"), path: "/privacy" })
}

export default function PrivacyPage() {
  return <InfoPage pageKey="privacy" />
}
