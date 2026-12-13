/**
 * @file app/[locale]/auth/layout.tsx
 * @role Visual shell only: logo, card and legal footer.
 * Session guards live in each page.
 */

import * as React from "react"
import { getTranslations } from "next-intl/server"

import { Link } from "@/i18n/navigation"
import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { AppLogo } from "@/components/shared/app-logo"
import { Card } from "@/components/ui/card"

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getTranslations("AuthLayout")
  const legalLinkClass =
    "font-medium text-foreground underline-offset-4 hover:underline"

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 px-4 py-10">
      <Link
        href={APP_ROUTES.HOME}
        aria-label={APP_CONFIG.NAME}
        className="flex size-12 items-center justify-center rounded-[50%] bg-primary corner-squircle"
      >
        <AppLogo className="size-7 text-primary-foreground" />
      </Link>

      <Card className="w-full max-w-md gap-6 py-6 sm:py-8">{children}</Card>

      <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
        {t("TERMS_PREFIX")}{" "}
        <Link href={APP_ROUTES.TERMS ?? "#"} className={legalLinkClass}>
          {t("TERMS_OF_SERVICE")}
        </Link>{" "}
        {t("TERMS_AND")}{" "}
        <Link href={APP_ROUTES.PRIVACY ?? "#"} className={legalLinkClass}>
          {t("PRIVACY_POLICY")}
        </Link>
        {t("TERMS_SUFFIX")}
      </p>
    </main>
  )
}
