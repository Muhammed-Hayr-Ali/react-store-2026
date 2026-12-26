import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { FolderKanbanIcon } from "lucide-react"

import { MediaManager } from "@/components/dashboard/media/media-manager"
import { manageStorageFolder } from "@/lib/actions/storage/folder-actions"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface PageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ bucket?: string; folder?: string }>
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB"]
  const exp = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  )
  const val = bytes / Math.pow(1024, exp)
  return `${val >= 10 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "MediaManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params, searchParams }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_MEDIA_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const resolvedSearch = await searchParams
  const initialBucket = resolvedSearch.bucket?.trim() || "public"
  const initialFolder = resolvedSearch.folder?.trim() || ""

  const t = await getTranslations({ locale, namespace: "MediaManagement" })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const [listResult, statsResult] = await Promise.all([
    manageStorageFolder({
      action: "list",
      bucket: initialBucket,
      folder: initialFolder,
    }),
    manageStorageFolder({
      action: "stats",
      bucket: initialBucket,
      folder: initialFolder,
    }),
  ])

  if (!listResult.success || listResult.data.action !== "list") {
    throw new Error(
      errorT(
        getActionErrorKey(listResult.success ? undefined : listResult.error)
      )
    )
  }

  if (!statsResult.success || statsResult.data.action !== "stats") {
    throw new Error(
      errorT(
        getActionErrorKey(statsResult.success ? undefined : statsResult.error)
      )
    )
  }

  const { fileCount, subFolderCount, totalBytes } = statsResult.data.stats
  const hasSummary = fileCount > 0 || subFolderCount > 0 || totalBytes > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <FolderKanbanIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>

          {hasSummary ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
              <span>
                <span className="font-semibold text-foreground">
                  {fileCount.toLocaleString(locale)}
                </span>{" "}
                {t("STATS_FILES")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {subFolderCount.toLocaleString(locale)}
                </span>{" "}
                {t("STATS_FOLDERS")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  <bdi>{formatBytes(totalBytes)}</bdi>
                </span>{" "}
                {t("STATS_SIZE")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </header>

      <MediaManager
        initialBucket={initialBucket}
        initialFolder={initialFolder}
        initialItems={listResult.data.items}
        initialStats={statsResult.data.stats}
      />
    </div>
  )
}