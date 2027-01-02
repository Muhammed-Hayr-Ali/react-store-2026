// @file app/[locale]/dashboard/newsletter/page.tsx

import { getTranslations } from "next-intl/server"
import { MailIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { NewsletterSubscribersTable } from "@/components/dashboard/newsletter/newsletter-subscribers-table"
import { getNewsletterSubscribers } from "@/lib/actions/newsletter"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "NewsletterSubscribersManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission([PERMISSIONS.MANAGE_NEWSLETTER])
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "NewsletterSubscribersManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const subscribersResult = await getNewsletterSubscribers()
  if (!subscribersResult.success) {
    throw new Error(errorT(getActionErrorKey(subscribersResult.error)))
  }

  const subscribers = subscribersResult.data
  const totalCount = subscribers.length
  const activeCount = subscribers.filter((s) => s.status === "active").length
  const unsubscribedCount = subscribers.filter(
    (s) => s.status === "unsubscribed"
  ).length
  const hasSummary =
    totalCount > 0 || activeCount > 0 || unsubscribedCount > 0

  return (
    <NewsletterSubscribersTable
      initialSubscribers={subscribers}
      header={
        <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <MailIcon className="size-4" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t("PAGE_TITLE")}
              </h1>
            </div>

            {hasSummary ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                <span>
                  <span className="font-semibold text-foreground">
                    {totalCount.toLocaleString(locale)}
                  </span>{" "}
                  {t("TOTAL_COUNT")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {activeCount.toLocaleString(locale)}
                  </span>{" "}
                  {t("ACTIVE_COUNT")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-muted-foreground">
                    {unsubscribedCount.toLocaleString(locale)}
                  </span>{" "}
                  {t("UNSUBSCRIBED_COUNT")}
                </span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t("PAGE_DESCRIPTION")}
              </p>
            )}
          </div>
        </div>
      }
    />
  )
}