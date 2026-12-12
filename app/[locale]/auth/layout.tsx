/**
 * @file app/[locale]/auth/layout.tsx
 * @role Master authentication layout providing unified card boundaries,
 * @inputs children, params, locale
 * @outputs Rendered JSX.
 *
 * localized RTL navigation, and accessible legal compliance footer pinned at the bottom
 * with centered containment and proper mobile padding.
 */

import * as React from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { APP_ROUTES } from "@/lib/config/app-routes"
import { FieldDescription } from "@/components/ui/field"
import { AppLogo } from "@/components/shared/app-logo"
import { getCurrentUser } from "@/lib/actions/users"
import { createServerClient } from "@/lib/database/supabase/server"

interface AuthLayoutProps {
  children: React.ReactNode
  params: Promise<{
    locale: string
  }>
}

export default async function AuthLayout({
  children,
  params,
}: AuthLayoutProps) {
  const { locale } = await params
  const t = await getTranslations("AuthLayout")

  // Zero-Trust Session Check: Redirect fully authenticated users (skip pending AAL2 challenge)
  const userResult = await getCurrentUser()
  if (userResult.success && userResult.data) {
    const supabase = await createServerClient()
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

    const isPendingMfa =
      aalData?.currentLevel === "aal1" && aalData?.nextLevel === "aal2"

    if (!isPendingMfa) {
      redirect(APP_ROUTES.HOME)
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-between gap-6 bg-muted p-6 pb-0 md:p-10 md:pb-0">
      <div />

      {/* الحاوية الأوسط: تأخذ عرضاً أقصى ثابتاً وتتمركز في المنتصف مع حشوة أفقية للشاشات الصغيرة */}
      <div className="flex w-full max-w-md flex-col items-center justify-center gap-6 px-4 sm:px-0">
        <Link
          href={APP_ROUTES.HOME}
          className="flex items-center gap-2 self-center font-medium"
        >
          <div className="flex size-10 items-center justify-center rounded-[50%] bg-primary corner-squircle">
            <AppLogo className="size-6 text-white" />
          </div>
        </Link>

        {/* تغليف الأطفال لضمان أخذهم عرض الحاوية بالكامل حتى الـ max-w-md */}
        <div className="w-full">{children}</div>
      </div>

      <FieldDescription className="mb-0 p-0 text-center text-[10px] leading-relaxed text-muted-foreground/80">
        {t("TERMS_PREFIX")}{" "}
        <Link
          href={`/${locale}${APP_ROUTES.TERMS ?? "#"}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          {t("TERMS_OF_SERVICE")}
        </Link>{" "}
        {t("TERMS_AND")}{" "}
        <Link
          href={`/${locale}${APP_ROUTES.PRIVACY ?? "#"}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          {t("PRIVACY_POLICY")}
        </Link>
        {t("TERMS_SUFFIX")}
      </FieldDescription>
    </div>
  )
}