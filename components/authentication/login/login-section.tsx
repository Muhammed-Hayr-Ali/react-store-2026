/**
 * @file components/authentication/login/login-section.tsx
 * @role Server section: session guard, header and content.
 */

import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"

import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { COOKIES_KEYS } from "@/lib/config/app_config"
import { LoginForm } from "./login-form"

export async function LoginSection() {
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
