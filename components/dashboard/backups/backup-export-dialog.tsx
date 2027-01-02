// components/dashboard/backups/backup-export-dialog.tsx

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  AlertTriangleIcon,
  DownloadIcon,
  FileJsonIcon,
  KeyRoundIcon,
  LoaderCircleIcon,
  ServerIcon,
  ShieldCheckIcon,
} from "lucide-react"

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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getBackupErrorMessage } from "@/lib/backup/errors"

type ExportFormat = "env" | "passphrase" | "plain"

interface BackupExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: React.ReactElement
}

async function readJsonSafe(
  response: Response
): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(`HTTP_${response.status}_NON_JSON`)
  }
}

export function BackupExportDialog({
  open,
  onOpenChange,
  trigger,
}: BackupExportDialogProps) {
  const t = useTranslations("BackupsManagement")
  const [format, setFormat] = React.useState<ExportFormat>("env")
  const [passphrase, setPassphrase] = React.useState("")
  const [confirmPassphrase, setConfirmPassphrase] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isExporting, setIsExporting] = React.useState(false)

  const resetForm = React.useCallback(() => {
    setFormat("env")
    setPassphrase("")
    setConfirmPassphrase("")
    setErrorMessage(null)
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (isExporting) return
    onOpenChange(nextOpen)
    if (!nextOpen) {
      resetForm()
    }
  }

  const handleExport = async (event: React.FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)

    const trimmed = passphrase.trim()
    const trimmedConfirm = confirmPassphrase.trim()

    if (format === "passphrase") {
      if (trimmed.length < 8) {
        setErrorMessage(t("EXPORT_PASSPHRASE_MIN_LENGTH"))
        return
      }
      if (trimmed !== trimmedConfirm) {
        setErrorMessage(t("EXPORT_PASSPHRASE_MISMATCH"))
        return
      }
    }

    setIsExporting(true)

    try {
      const response = await fetch("/api/v1/backup/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          format,
          ...(format === "passphrase" ? { passphrase: trimmed } : {}),
        }),
      })

      if (!response.ok) {
        const err = await readJsonSafe(response)
        const code =
          typeof err.error === "string" ? err.error : "EXPORT_FAILED"
        throw new Error(code)
      }

      const blob = await response.blob()
      const disposition = response.headers.get("Content-Disposition") ?? ""
      const fallbackName =
        format === "plain"
          ? "marketna-backup.json"
          : format === "passphrase"
            ? "marketna-backup-protected.enc"
            : "marketna-backup.enc"
      const filename =
        /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName

      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)

      toast.success(t("EXPORT_SUCCESS"))
      resetForm()
      onOpenChange(false)
    } catch (error) {
      const message = getBackupErrorMessage(error, t, "EXPORT_ERROR")
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3">
        <form onSubmit={handleExport} className="contents">
          <DialogHeader className="rounded-3xl bg-background px-5 py-4 pe-12 text-start">
            <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
                <DownloadIcon className="size-4" />
              </span>
              {t("EXPORT_BUTTON")}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t("EXPORT_DIALOG_DESCRIPTION")}
            </DialogDescription>
          </DialogHeader>

          <DialogBody
            className="rounded-3xl bg-background"
            contentClassName="space-y-3 px-5 py-4"
          >
            <FieldGroup className="space-y-3.5">
              <Field>
                <FieldLabel htmlFor="export-format-select" className="text-xs">
                  {t("EXPORT_FORMAT_LABEL")}
                </FieldLabel>
                <Select
                  value={format}
                  onValueChange={(value) => {
                    setFormat(value as ExportFormat)
                    setErrorMessage(null)
                  }}
                  disabled={isExporting}
                >
                  <SelectTrigger
                    id="export-format-select"
                    className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="env" className="rounded-xl text-xs">
                      <span className="flex items-center gap-2">
                        <ServerIcon className="size-3.5 text-primary" />
                        <span>{t("EXPORT_FORMAT_ENV")}</span>
                      </span>
                    </SelectItem>
                    <SelectItem
                      value="passphrase"
                      className="rounded-xl text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <KeyRoundIcon className="size-3.5 text-primary" />
                        <span>{t("EXPORT_FORMAT_PASSPHRASE")}</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="plain" className="rounded-xl text-xs">
                      <span className="flex items-center gap-2">
                        <FileJsonIcon className="size-3.5 text-amber-600" />
                        <span>{t("EXPORT_FORMAT_PLAIN")}</span>
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              {format === "passphrase" && (
                <>
                  <Field data-invalid={Boolean(errorMessage)}>
                    <FieldLabel htmlFor="export-passphrase" className="text-xs">
                      {t("EXPORT_PASSPHRASE_LABEL")}
                    </FieldLabel>
                    <Input
                      id="export-passphrase"
                      type="password"
                      value={passphrase}
                      onChange={(e) => {
                        setPassphrase(e.target.value)
                        if (errorMessage) setErrorMessage(null)
                      }}
                      disabled={isExporting}
                      autoComplete="new-password"
                      placeholder={t("EXPORT_PASSPHRASE_PLACEHOLDER")}
                      className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                    />
                  </Field>

                  <Field data-invalid={Boolean(errorMessage)}>
                    <FieldLabel
                      htmlFor="export-passphrase-confirm"
                      className="text-xs"
                    >
                      {t("EXPORT_PASSPHRASE_CONFIRM_LABEL")}
                    </FieldLabel>
                    <Input
                      id="export-passphrase-confirm"
                      type="password"
                      value={confirmPassphrase}
                      onChange={(e) => {
                        setConfirmPassphrase(e.target.value)
                        if (errorMessage) setErrorMessage(null)
                      }}
                      disabled={isExporting}
                      autoComplete="new-password"
                      placeholder={t("EXPORT_PASSPHRASE_CONFIRM_PLACEHOLDER")}
                      className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                    />
                    {errorMessage && (
                      <FieldError errors={[{ message: errorMessage }]} />
                    )}
                  </Field>
                </>
              )}
            </FieldGroup>

            {format === "env" && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-muted/45 p-3 text-[11px] text-muted-foreground">
                <ShieldCheckIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>{t("EXPORT_ENV_HINT")}</span>
              </div>
            )}

            {format === "passphrase" && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-muted/45 p-3 text-[11px] text-muted-foreground">
                <KeyRoundIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>{t("EXPORT_PASSPHRASE_HINT")}</span>
              </div>
            )}

            {format === "plain" && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/12 p-3 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("EXPORT_PLAIN_WARNING")}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter className="flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={isExporting}
              onClick={() => handleOpenChange(false)}
              className="h-9 rounded-full bg-muted/60 px-4 text-xs hover:bg-muted"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              variant={format === "plain" ? "destructive" : "default"}
              disabled={isExporting}
              className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
            >
              {isExporting && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              <span>
                {isExporting ? t("EXPORTING_BUTTON") : t("EXPORT_BUTTON")}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

