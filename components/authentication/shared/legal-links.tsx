"use client"

import { useTranslations } from "next-intl"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"

/** "<prefix> Terms of Service and Privacy Policy." */
export function LegalLinks({ prefix }: { prefix?: string }) {
  const t = useTranslations("AuthLayout")
  const linkClass = "font-semibold text-foreground underline underline-offset-4"

  return (
    <>
      {prefix ?? t("TERMS_PREFIX")}{" "}
      <Link href={APP_ROUTES.TERMS ?? "#"} className={linkClass}>
        {t("TERMS_OF_SERVICE")}
      </Link>{" "}
      {t("TERMS_AND")}{" "}
      <Link href={APP_ROUTES.PRIVACY ?? "#"} className={linkClass}>
        {t("PRIVACY_POLICY")}
      </Link>
      {t("TERMS_SUFFIX")}
    </>
  )
}
