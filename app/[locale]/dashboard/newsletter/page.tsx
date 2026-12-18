// @file app/[locale]/dashboard/newsletter/page.tsx

import { getTranslations } from "next-intl/server"
import { MailIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { NewsletterSubscribersTable } from "@/components/dashboard/newsletter/newsletter-subscribers-table"
import { SubscribersSummary } from "@/components/dashboard/newsletter/subscribers-summary"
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
  const activeCount = subscribers.filter((s) => s.status === "active").length
  const unsubscribedCount = subscribers.filter(
    (s) => s.status === "unsubscribed"
  ).length

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <MailIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t("PAGE_DESCRIPTION")}
          </p>
        </div>
      </div>

      <SubscribersSummary
        totalCount={subscribers.length}
        activeCount={activeCount}
        unsubscribedCount={unsubscribedCount}
      />

      <NewsletterSubscribersTable initialSubscribers={subscribers} />
    </div>
  )
}
