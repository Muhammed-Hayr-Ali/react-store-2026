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

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "MediaManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ searchParams }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_MEDIA_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const resolvedSearch = await searchParams
  const initialBucket = resolvedSearch.bucket?.trim() || "public"
  const initialFolder = resolvedSearch.folder?.trim() || ""

  const t = await getTranslations("MediaManagement")
  const errorT = await getTranslations("ActionErrors")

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

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex items-center gap-2 border-b border-border/40 pb-4">
        <span className="flex size-7 items-center justify-center rounded-lg bg-secondary">
          <FolderKanbanIcon className="size-4" />
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t("PAGE_TITLE")}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t("PAGE_DESCRIPTION")}
          </p>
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
