/**
 * @file app/[locale]/auth/callback/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { CallbackSection } from "@/components/authentication/callback/callback-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface CallbackPageProps {
  searchParams: Promise<{
    code?: string
    error?: string
    error_code?: string
    error_description?: string
  }>
}

export async function generateMetadata() {
  const t = await getTranslations("AuthCallback")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default function CallbackPage({ searchParams }: CallbackPageProps) {
  return <CallbackSection searchParams={searchParams} />
}
