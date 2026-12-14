/**
 * @file components/authentication/reset-password/reset-password-section.tsx
 * @role Server section: session guard, header and content.
 */

import { AlertTriangleIcon } from "lucide-react"
import { getTranslations } from "next-intl/server"

import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { Button } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { ResetPasswordForm } from "./reset-password-form"

export async function ResetPasswordSection({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  await redirectIfAuthenticated({ allowPendingMfa: true })
  const { token } = await searchParams
  const t = await getTranslations("ResetPassword")

  if (!token) {
    return (
      <>
        <AuthHeader
          icon={<AlertTriangleIcon />}
          tone="destructive"
          title={t("MISSING_TOKEN_TITLE")}
          description={t("MISSING_TOKEN_DESCRIPTION")}
        />
        <AuthBody>
          <Button variant="outline" className="h-11 w-full rounded-full lg:h-10" asChild>
            <Link href={APP_ROUTES.AUTH.FORGOT_PASSWORD}>
              {t("REQUEST_NEW_LINK_BUTTON")}
            </Link>
          </Button>
        </AuthBody>
      </>
    )
  }

  return (
    <>
      <AuthHeader title={t("TITLE")} description={t("SUBTITLE")} />
      <AuthBody>
        <ResetPasswordForm token={token} />
      </AuthBody>
    </>
  )
}
