import { getTranslations } from "next-intl/server"
import { ImagesIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { MediaManager } from "@/components/dashboard/media/media-manager"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import {
  manageStorageFolder,
  type FolderStats,
} from "@/lib/actions/storage/folder-actions"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "MediaManagement",
  })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_MEDIA_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "MediaManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const bucket = "public"
  const folder = ""

  const [listResult, statsResult] = await Promise.all([
    manageStorageFolder({ action: "list", bucket, folder }),
    manageStorageFolder({ action: "stats", bucket, folder }),
  ])

  if (!listResult.success || listResult.data.action !== "list") {
    throw new Error(
      errorT(
        getActionErrorKey(
          listResult.success ? "UNEXPECTED_ERROR" : listResult.error
        )
      )
    )
  }
  const stats: FolderStats =
    statsResult.success && statsResult.data.action === "stats"
      ? statsResult.data.stats
      : {
          folderPath: folder,
          subFolderCount: 0,
          fileCount: 0,
          totalBytes: 0,
        }
  return (
    <MediaManager
      initialBucket={bucket}
      initialFolder={folder}
      initialItems={listResult.data.items}
      initialStats={stats}
      header={
        <div className="flex flex-col gap-2 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <ImagesIcon className="size-4" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t("PAGE_TITLE")}
              </h1>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("PAGE_DESCRIPTION")}
            </p>
          </div>
        </div>
      }
    />
  )
}
