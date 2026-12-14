/**
 * @file app/[locale]/auth/forgot-password/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { ForgotPasswordSection } from "@/components/authentication/forgot-password/forgot-password-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface ForgotPasswordPageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: ForgotPasswordPageProps) {
  await params
  const t = await getTranslations("ForgotPassword")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordSection />
}
