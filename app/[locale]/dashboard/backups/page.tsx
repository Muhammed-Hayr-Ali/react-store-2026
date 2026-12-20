/**
 * @file app/[locale]/dashboard/backups/page.tsx
 * @role Backup and restore management page in the admin dashboard.
 */

import { getTranslations } from "next-intl/server"
import { DatabaseBackupIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { BACKUP_TABLES } from "@/lib/backup/schema"
import { getBackupTableCounts } from "@/lib/backup/server"
import { BackupsSummary } from "@/components/dashboard/backups/backups-summary"
import {
  BackupsTable,
  type BackupTableRow,
} from "@/components/dashboard/backups/backups-table"

interface PageProps {
  params: Promise<{ locale: string }>
}

const TABLE_GROUPS: Record<string, "auth" | "catalog" | "sales" | "support"> = {
  roles: "auth",
  profiles: "auth",
  user_roles: "auth",
  categories: "catalog",
  brands: "catalog",
  products: "catalog",
  product_variants: "catalog",
  product_reviews: "catalog",
  wishlists: "catalog",
  carts: "sales",
  cart_items: "sales",
  exchange_rates: "sales",
  promo_banners: "sales",
  newsletter_subscribers: "sales",
  addresses: "sales",
  orders: "sales",
  order_items: "sales",
  support_tickets: "support",
  support_messages: "support",
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "BackupsManagement" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.MANAGE_BACKUPS)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const [t, counts] = await Promise.all([
    getTranslations({ locale, namespace: "BackupsManagement" }),
    getBackupTableCounts(),
  ])

  const initialRows: BackupTableRow[] = BACKUP_TABLES.map((table, index) => ({
    table,
    group: TABLE_GROUPS[table] ?? "catalog",
    sortOrder: index + 1,
    rowsInBundle: counts[table] ?? 0,
    metaCount: counts[table] ?? 0,
    countMismatch: false,
    status: "ready",
  }))

  const authCount = initialRows.filter((r) => r.group === "auth").length
  const catalogCount = initialRows.filter((r) => r.group === "catalog").length
  const salesCount = initialRows.filter((r) => r.group === "sales").length
  const supportCount = initialRows.filter((r) => r.group === "support").length

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <DatabaseBackupIcon className="size-4 text-foreground" />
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

      <BackupsSummary
        totalTables={initialRows.length}
        catalogTables={catalogCount}
        salesAndAuthTables={authCount + salesCount + supportCount}
        totalLabel={t("TOTAL_TABLES")}
        catalogLabel={t("CATALOG_TABLES")}
        operationalLabel={t("OPERATIONAL_TABLES")}
      />

      <BackupsTable initialRows={initialRows} />
    </div>
  )
}