import { getTranslations } from "next-intl/server"

import { getDashboardOverviewData } from "@/lib/actions/dashboard/overview"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { Overview } from "@/components/dashboard/overview/overview"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "DashboardPage" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function DashboardOverviewPage({ params }: PageProps) {
  const { locale } = await params
  const data = await getDashboardOverviewData(locale)

  return <Overview data={data} locale={locale} />
}
