/**
 * @file app/[locale]/auth/signup/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { SignUpSection } from "@/components/authentication/signup/signup-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface SignUpPageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: SignUpPageProps) {
  await params
  const t = await getTranslations("SignUp")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default function SignUpPage() {
  return <SignUpSection />
}
