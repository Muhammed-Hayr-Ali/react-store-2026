/**
 * @file components/dashboard/overview/overview-loader.tsx
 * @role Server Component that fetches dashboard overview statistics and passes them to the client view.
 */

import { getDashboardOverviewData } from "@/lib/actions/dashboard/overview"
import { OverviewClient } from "@/components/dashboard/overview/overview-client"

interface OverviewLoaderProps {
  locale: string
}

export async function OverviewLoader({ locale }: OverviewLoaderProps) {
  const data = await getDashboardOverviewData(locale)

  return <OverviewClient data={data} locale={locale} />
}