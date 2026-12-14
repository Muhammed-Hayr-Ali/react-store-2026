/**
 * @file app/[locale]/auth/reset-password/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { ResetPasswordSection } from "@/components/authentication/reset-password/reset-password-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface ResetPasswordPageProps {
  params: Promise<{
    locale: string
  }>
  searchParams: Promise<{
    token?: string
  }>
}

export async function generateMetadata({ params }: ResetPasswordPageProps) {
  await params
  const t = await getTranslations("ResetPassword")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  return <ResetPasswordSection searchParams={searchParams} />
}
