/**
 * @file app/[locale]/auth/signup/page.tsx
 */

import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { AuthBody } from "@/components/authentication/auth-body"
import { AuthHeader } from "@/components/authentication/auth-header"
import { SignUpForm } from "@/components/authentication/sign-up-form"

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

export default async function SignUpPage() {
  await redirectIfAuthenticated({ allowPendingMfa: true })
  const t = await getTranslations("SignUp")

  return (
    <>
      <AuthHeader title={t("TITLE")} description={t("SUBTITLE")} />
      <AuthBody>
        <SignUpForm />
      </AuthBody>
    </>
  )
}
