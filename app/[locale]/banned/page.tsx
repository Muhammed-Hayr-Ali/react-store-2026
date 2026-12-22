/**
 * @file app/[locale]/banned/page.tsx
 * @role Screen shown to restricted accounts. `lib/middleware/ban-guard.ts`
 * @inputs searchParams
 * @outputs Rendered JSX.
 *
 * redirects here, and rewrites here with `?reason=check_failed` when the ban
 * lookup itself errored (fail-closed).
 */

import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { APP_ROUTES } from "@/lib/config/app-routes"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "@/lib/actions/users"
import { BannedScreen } from "@/components/authentication/banned/banned-screen"
import { getTranslations } from "next-intl/server"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Banned")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/banned",
    noindex: true,
  })
}

interface BannedPageProps {
  searchParams: Promise<{ reason?: string | string[] }>
}

export default async function BannedPage({ searchParams }: BannedPageProps) {
  const { reason: reasonParam } = await searchParams
  const reasonFlag = Array.isArray(reasonParam) ? reasonParam[0] : reasonParam

  const userResult = await getCurrentUser()

  // تعذّر تحديد المستخدم أو حالته: نعرض حالة "فشل التحقق" بدل السماح بالمرور
  if (!userResult.success) {
    return <BannedScreen reason={null} checkFailed />
  }

  const currentUser = userResult.data
  if (!currentUser) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  if (reasonFlag === "check_failed") {
    return <BannedScreen reason={null} checkFailed />
  }

  const supabase = await createServerClient()
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("status, ban_reason")
    .eq("id", currentUser.id)
    .maybeSingle()

  if (error) {
    console.error("[banned] Failed to load ban details", {
      code: error.code,
      message: error.message,
    })
    return <BannedScreen reason={null} checkFailed />
  }

  return <BannedScreen reason={profile?.ban_reason ?? null} />
}
