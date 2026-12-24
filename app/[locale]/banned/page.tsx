/**
 * @file app/[locale]/banned/page.tsx
 * @outputs Rendered JSX.
 *
 * Displays the banned account screen without requiring an active session or
 * querying profile ban metadata.
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { BannedScreen } from "@/components/authentication/banned/banned-screen"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Banned")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/banned",
    noindex: true,
  })
}

export default function BannedPage() {
  return <BannedScreen />
}