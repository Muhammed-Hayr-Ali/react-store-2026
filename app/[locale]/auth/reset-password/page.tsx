/**
 * @file app/[locale]/auth/reset-password/page.tsx
 */

import { AlertTriangleIcon } from "lucide-react"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Link } from "@/i18n/navigation"
import { Button } from "@/components/ui/button"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { AuthBody } from "@/components/authentication/auth-body"
import { AuthHeader } from "@/components/authentication/auth-header"
import { ResetPasswordForm } from "@/components/authentication/reset-password-form"

interface ResetPasswordPageProps {
  params: Promise<{
    locale: string
  }>
  searchParams: Promise<{
    token?: string
  }>
}

export async function generateMetadata({ params }: ResetPasswordPageProps) {
  await params
  const t = await getTranslations("ResetPassword")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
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
          <Button variant="outline" className="h-10 w-full" asChild>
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
