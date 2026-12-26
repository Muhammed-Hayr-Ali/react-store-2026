/**
 * @file components/dashboard/media/media-summary.tsx
 * @role Displays media library statistics summary cards with animated numbers, visual color legends, and localization support.
 * @inputs fileCount, folderCount, totalBytes
 * @outputs Rendered JSX.
 */

"use client"

import { useTranslations } from "next-intl"
import { FilesIcon, FolderIcon, HardDriveIcon } from "lucide-react"
import { AnimatedNumber } from "@/components/shared/animated-number"

interface MediaSummaryProps {
  fileCount: number
  folderCount: number
  totalBytes: number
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

export function MediaSummary({
  fileCount,
  folderCount,
  totalBytes,
}: MediaSummaryProps) {
  const t = useTranslations("MediaManagement")

  return (
    <div className="hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-3">
      {/* 1. Files */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("STATS_FILES")}
            </p>
            <p className="text-base font-bold text-foreground tabular-nums sm:text-xl">
              <AnimatedNumber value={fileCount} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground sm:size-8">
            <FilesIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-muted-foreground/60" />
          <span>{t("STATS_FILES_LEGEND")}</span>
        </div>
      </div>

      {/* 2. Folders */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("STATS_FOLDERS")}
            </p>
            <p className="text-base font-bold text-amber-600 tabular-nums sm:text-xl dark:text-amber-400">
              <AnimatedNumber value={folderCount} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-amber-600 sm:size-8 dark:text-amber-400">
            <FolderIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-amber-500" />
          <span>{t("STATS_FOLDERS_LEGEND")}</span>
        </div>
      </div>

      {/* 3. Size */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("STATS_SIZE")}
            </p>
            <p className="text-base font-bold text-emerald-600 tabular-nums sm:text-xl dark:text-emerald-400">
              <bdi>{formatBytes(totalBytes)}</bdi>
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-600 sm:size-8 dark:text-emerald-400">
            <HardDriveIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span>{t("STATS_SIZE_LEGEND")}</span>
        </div>
      </div>
    </div>
  )
}
