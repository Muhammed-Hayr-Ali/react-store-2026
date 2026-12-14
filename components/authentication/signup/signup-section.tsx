/**
 * @file components/authentication/signup/signup-section.tsx
 * @role Server section: session guard, header and content.
 */

import { getTranslations } from "next-intl/server"

import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { SignUpForm } from "./sign-up-form"

export async function SignUpSection() {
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
