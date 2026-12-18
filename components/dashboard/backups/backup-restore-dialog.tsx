"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  DatabaseBackupIcon,
  FileJsonIcon,
  LoaderCircleIcon,
  ShieldAlertIcon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { BackupBundle } from "@/lib/backup/schema"

export interface PreviewTableResult {
  table: string
  rows_in_bundle: number
  meta_count: number
  count_mismatch: boolean
}

export interface BackupPreviewPayload {
  valid: boolean
  meta: BackupBundle["meta"]
  total_rows: number
  tables: PreviewTableResult[]
}

interface BackupRestoreDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "upsert" | "replace"
  onModeChange: (mode: "upsert" | "replace") => void
  onBundlePreviewed: (
    bundle: BackupBundle,
    preview: BackupPreviewPayload
  ) => void
  onRequestConfirmRestore: () => void
  trigger?: React.ReactElement
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function BackupRestoreDialog({
  open,
  onOpenChange,
  mode,
  onModeChange,
  onBundlePreviewed,
  onRequestConfirmRestore,
  trigger,
}: BackupRestoreDialogProps) {
  const t = useTranslations("BackupsManagement")
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const dragDepthRef = React.useRef(0)

  const [isDragging, setIsDragging] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [fileName, setFileName] = React.useState<string | null>(null)
  const [fileSize, setFileSize] = React.useState<number | null>(null)
  const [preview, setPreview] = React.useState<BackupPreviewPayload | null>(
    null
  )

  const resetState = React.useCallback(() => {
    dragDepthRef.current = 0
    setIsDragging(false)
    setFileName(null)
    setFileSize(null)
    setPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (isLoading) return
    onOpenChange(nextOpen)
    if (!nextOpen) {
      resetState()
    }
  }

  const processFile = React.useCallback(
    async (file: File) => {
      setPreview(null)
      setFileName(null)
      setFileSize(null)

      const isJson =
        file.type === "application/json" ||
        file.name.toLowerCase().endsWith(".json")

      if (!isJson) {
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
        toast.error(t("PREVIEW_ERROR"))
        return
      }

      setIsLoading(true)
      try {
        const text = await file.text()
        const parsed = JSON.parse(text) as BackupBundle

        const response = await fetch("/api/v1/backup/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed),
        })
        const data = await response.json()

        if (!response.ok || !data.valid) {
          throw new Error(data.error || "INVALID_BACKUP")
        }

        setFileName(file.name)
        setFileSize(file.size)
        setPreview(data as BackupPreviewPayload)
        onBundlePreviewed(parsed, data as BackupPreviewPayload)
        toast.success(t("PREVIEW_SUCCESS"))
      } catch (error) {
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
        toast.error(error instanceof Error ? error.message : t("PREVIEW_ERROR"))
      } finally {
        setIsLoading(false)
      }
    },
    [onBundlePreviewed, t]
  )

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return
    await processFile(file)
  }

  const handleDragEnter = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isLoading) return
    dragDepthRef.current += 1
    if (event.dataTransfer.items?.length) {
      setIsDragging(true)
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isLoading) return
    event.dataTransfer.dropEffect = "copy"
    if (!isDragging) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDragging(false)
    }
  }

  const handleDrop = async (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setIsDragging(false)
    if (isLoading) return

    const file = event.dataTransfer.files?.[0]
    if (!file) return
    await processFile(file)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <DatabaseBackupIcon className="size-4 text-primary" />
            </span>
            {t("RESTORE_DIALOG_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("RESTORE_DIALOG_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel htmlFor="backup-bundle-file" className="text-xs">
                {t("BACKUP_FILE_LABEL")}
              </FieldLabel>

              <input
                ref={fileInputRef}
                id="backup-bundle-file"
                type="file"
                accept="application/json,.json"
                disabled={isLoading}
                onChange={handleFileChange}
                className="sr-only"
              />

              {!fileName ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    isDragging
                      ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                      : "border-border bg-muted/20 hover:border-primary/50 hover:bg-muted/40"
                  }`}
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                    {isLoading ? (
                      <LoaderCircleIcon className="size-5 animate-spin" />
                    ) : (
                      <UploadCloudIcon className="size-5" />
                    )}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-foreground">
                      {isLoading
                        ? t("VERIFYING_BUNDLE")
                        : t("BACKUP_FILE_LABEL")}
                    </p>
                    <p className="text-[11px] text-muted-foreground">.json</p>
                  </div>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <FileJsonIcon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-foreground">
                        {fileName}
                      </p>
                      {fileSize !== null && (
                        <p className="text-[11px] text-muted-foreground">
                          {formatBytes(fileSize)}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isLoading}
                    onClick={resetState}
                    className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </div>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="restore-mode-select" className="text-xs">
                {t("RESTORE_MODE_LABEL")}
              </FieldLabel>
              <Select
                value={mode}
                onValueChange={(value) =>
                  onModeChange(value as "upsert" | "replace")
                }
                disabled={isLoading}
              >
                <SelectTrigger id="restore-mode-select" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upsert">{t("MODE_UPSERT")}</SelectItem>
                  <SelectItem value="replace">{t("MODE_REPLACE")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {preview && (
              <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {t("TOTAL_ROWS")}:
                    </span>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {preview.total_rows}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="rounded-full px-2 py-0.5 font-mono text-[11px] font-medium"
                  >
                    v{preview.meta.schema_version}
                  </Badge>
                </div>

                {mode === "replace" && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 text-[11px] text-amber-700 dark:text-amber-300">
                    <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>{t("REPLACE_MODE_WARNING")}</span>
                  </div>
                )}
              </div>
            )}
          </FieldGroup>
        </div>

        <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            onClick={() => handleOpenChange(false)}
            className="h-9 text-xs"
          >
            {t("CANCEL_BUTTON")}
          </Button>
          <Button
            type="button"
            variant={mode === "replace" ? "destructive" : "default"}
            disabled={!preview || isLoading}
            onClick={() => {
              handleOpenChange(false)
              onRequestConfirmRestore()
            }}
            className="h-9 text-xs"
          >
            {t("CONTINUE_TO_CONFIRM")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}