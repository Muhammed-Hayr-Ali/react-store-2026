/**
 * @file app/[locale]/auth/reset-password/page.tsx
 * @role Server Component page ensuring valid query tokens before form delegation.
 * @inputs params, locale, searchParams, token
 * @outputs Rendered JSX.
 */

import Link from "next/link"
import { getTranslations } from "next-intl/server"
import { AlertTriangleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ResetPasswordForm } from "@/components/authentication/reset-password-form"
import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createMetadata } from "@/lib/config/metadata_generator"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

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
  params,
  searchParams,
}: ResetPasswordPageProps) {
  await params
  const { token } = await searchParams
  const t = await getTranslations("ResetPassword")

  // Fallback view when token query param is missing
  if (!token) {
    return (
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">{t("TITLE")}</CardTitle>
          <CardDescription>{t("SUBTITLE")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex w-full flex-col items-center text-center">
            <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangleIcon className="size-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {t("MISSING_TOKEN_TITLE")}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t("MISSING_TOKEN_DESCRIPTION")}
            </p>
            <Button
              variant="outline"
              className="mt-6 h-9 w-full text-xs font-medium shadow-xs"
              asChild
            >
              <Link href={APP_ROUTES.AUTH.FORGOT_PASSWORD}>
                {t("REQUEST_NEW_LINK_BUTTON")}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-xl">{t("TITLE")}</CardTitle>
        <CardDescription>{t("SUBTITLE")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ResetPasswordForm token={token} />
      </CardContent>
    </Card>
  )
}
