// components/dashboard/backups/backup-restore-dialog.tsx

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  DatabaseBackupIcon,
  FileKeyIcon,
  FileJsonIcon,
  LoaderCircleIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getBackupErrorMessage } from "@/lib/backup/errors"
import type { BackupBundle } from "@/lib/backup/schema"

export interface PreviewTableResult {
  table: string
  rows_in_bundle: number
  meta_count: number
  count_mismatch: boolean
}

export interface BackupPreviewPayload {
  valid: boolean
  encrypted?: boolean
  meta: BackupBundle["meta"]
  total_rows: number
  tables: PreviewTableResult[]
}

interface BackupRestoreDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "upsert" | "replace"
  onModeChange: (mode: "upsert" | "replace") => void
  passphrase: string
  onPassphraseChange: (value: string) => void
  onBundlePreviewed: (payload: unknown, preview: BackupPreviewPayload) => void
  onRequestConfirmRestore: () => void
  trigger?: React.ReactElement
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function readJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(`HTTP_${response.status}_NON_JSON`)
  }
}

export function BackupRestoreDialog({
  open,
  onOpenChange,
  mode,
  onModeChange,
  passphrase,
  onPassphraseChange,
  onBundlePreviewed,
  onRequestConfirmRestore,
  trigger,
}: BackupRestoreDialogProps) {
  const t = useTranslations("BackupsManagement")
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const dragDepthRef = React.useRef(0)

  const [isDragging, setIsDragging] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [fileName, setFileName] = React.useState<string | null>(null)
  const [fileSize, setFileSize] = React.useState<number | null>(null)
  const [preview, setPreview] = React.useState<BackupPreviewPayload | null>(
    null
  )
  const [previewError, setPreviewError] = React.useState<string | null>(null)

  const resetState = React.useCallback(() => {
    dragDepthRef.current = 0
    setIsDragging(false)
    setSelectedFile(null)
    setFileName(null)
    setFileSize(null)
    setPreview(null)
    setPreviewError(null)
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
      setPreviewError(null)
      setSelectedFile(file)
      setFileName(file.name)
      setFileSize(file.size)

      const lower = file.name.toLowerCase()
      const isSupported =
        file.type === "application/json" ||
        file.type === "application/octet-stream" ||
        lower.endsWith(".json") ||
        lower.endsWith(".enc")

      if (!isSupported) {
        resetState()
        toast.error(t("PREVIEW_ERROR"))
        return
      }

      setIsLoading(true)
      try {
        const text = (await file.text()).trim()
        let parsedPayload: unknown = text
        if (text.startsWith("{")) {
          parsedPayload = JSON.parse(text)
        }

        const trimmedPassphrase = passphrase.trim()
        const response = await fetch("/api/v1/backup/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            bundle: parsedPayload,
            ...(trimmedPassphrase ? { passphrase: trimmedPassphrase } : {}),
          }),
        })
        const data = await readJsonSafe(response)

        if (!response.ok || !data.valid) {
          const errorCode =
            typeof data.error === "string" ? data.error : "INVALID_BACKUP"
          throw new Error(errorCode)
        }

        const payload = data as unknown as BackupPreviewPayload
        setPreview(payload)
        onBundlePreviewed(parsedPayload, payload)
        toast.success(t("PREVIEW_SUCCESS"))
      } catch (error) {
        const message = getBackupErrorMessage(error, t, "PREVIEW_ERROR")
        setPreview(null)
        setPreviewError(message)
        toast.error(message)
      } finally {
        setIsLoading(false)
      }
    },
    [onBundlePreviewed, passphrase, resetState, t]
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
    if (event.dataTransfer.items?.length) setIsDragging(true)
  }

  const handleDragOver = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isLoading) return
    event.dataTransfer.dropEffect = "copy"
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDragging(false)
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

  const isEncryptedFile = Boolean(fileName?.toLowerCase().endsWith(".enc"))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        className="flex w-[calc(100vw-2rem)] max-w-xl flex-col gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3"
      >
        <DialogHeader className="rounded-3xl bg-background px-5 py-4 text-start">
          <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <DatabaseBackupIcon className="size-4" />
            </span>
            {t("RESTORE_DIALOG_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("RESTORE_DIALOG_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <DialogBody
          className="rounded-3xl bg-background"
          contentClassName="px-5 py-4"
        >
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel htmlFor="backup-passphrase" className="text-xs">
                {t("PASSPHRASE_LABEL")}
              </FieldLabel>
              <Input
                id="backup-passphrase"
                type="password"
                value={passphrase}
                onChange={(e) => onPassphraseChange(e.target.value)}
                disabled={isLoading}
                autoComplete="off"
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="backup-bundle-file" className="text-xs">
                {t("BACKUP_FILE_LABEL")}
              </FieldLabel>

              <input
                ref={fileInputRef}
                id="backup-bundle-file"
                type="file"
                accept="application/json,application/octet-stream,.json,.enc"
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
                  className={`flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    isDragging
                      ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                      : "border-border/80 bg-muted/35 hover:border-primary/40 hover:bg-muted/55"
                  }`}
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-background text-primary">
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
                    <p className="text-[11px] text-muted-foreground">
                      .enc / .json
                    </p>
                  </div>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/45 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-primary">
                        {isEncryptedFile ? (
                          <FileKeyIcon className="size-4" />
                        ) : (
                          <FileJsonIcon className="size-4" />
                        )}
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
                      aria-label={t("CANCEL_BUTTON")}
                      className="size-8 shrink-0 rounded-full bg-background/80 text-muted-foreground hover:bg-background hover:text-foreground"
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </div>

                  {previewError && selectedFile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-destructive/12 px-3.5 py-2.5 text-[11px] text-destructive">
                      <span>{previewError}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isLoading}
                        onClick={() => processFile(selectedFile)}
                        className="h-7 gap-1.5 rounded-full bg-background/80 px-3 text-[11px] hover:bg-background"
                      >
                        <RefreshCwIcon className="size-3" />
                        <span>{t("VERIFYING_BUNDLE")}</span>
                      </Button>
                    </div>
                  )}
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
                <SelectTrigger
                  id="restore-mode-select"
                  className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  <SelectItem value="upsert" className="rounded-xl text-xs">
                    {t("MODE_UPSERT")}
                  </SelectItem>
                  <SelectItem value="replace" className="rounded-xl text-xs">
                    {t("MODE_REPLACE")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {preview && (
              <div className="space-y-3 rounded-2xl bg-muted/40 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {t("TOTAL_ROWS")}:
                    </span>
                    <span className="text-sm font-bold text-foreground tabular-nums">
                      {preview.total_rows}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {preview.encrypted && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-transparent bg-background px-2.5 py-0.5 text-[11px]"
                      >
                        AES-256-GCM
                      </Badge>
                    )}
                    <Badge
                      variant="secondary"
                      className="rounded-full bg-background px-2.5 py-0.5 font-mono text-[11px] font-medium"
                    >
                      v{preview.meta.schema_version}
                    </Badge>
                  </div>
                </div>

                {mode === "replace" && (
                  <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/12 p-3 text-[11px] text-amber-700 dark:text-amber-300">
                    <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>{t("REPLACE_MODE_WARNING")}</span>
                  </div>
                )}
              </div>
            )}
          </FieldGroup>
        </DialogBody>

        <DialogFooter className="flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            disabled={isLoading}
            onClick={() => handleOpenChange(false)}
            className="h-9 rounded-full bg-muted/60 px-4 text-xs hover:bg-muted"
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
            className="h-9 rounded-full px-4 text-xs shadow-none"
          >
            {t("CONTINUE_TO_CONFIRM")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}