/**
 * @file app/[locale]/auth/login/page.tsx
 */

import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG, COOKIES_KEYS } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { AuthBody } from "@/components/authentication/auth-body"
import { AuthHeader } from "@/components/authentication/auth-header"
import { LoginForm } from "@/components/authentication/login-form"

interface LoginPageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: LoginPageProps) {
  await params
  const t = await getTranslations("LoginForm")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function LoginPage() {
  await redirectIfAuthenticated()
  const t = await getTranslations("LoginForm")
  const cookieStore = await cookies()
  const loginMethod = cookieStore.get(COOKIES_KEYS.LOGIN_METHOD)?.value

  return (
    <>
      <AuthHeader title={t("TITLE")} description={t("SUBTITLE")} />
      <AuthBody>
        <LoginForm lastLoginMethod={loginMethod} />
      </AuthBody>
    </>
  )
}
