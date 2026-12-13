/**
 * @file app/[locale]/auth/forgot-password/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { ForgotPasswordForm } from "@/components/authentication/forgot-password-form"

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

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated()

  // The form owns its header because the success view replaces it.
  return <ForgotPasswordForm />
}
