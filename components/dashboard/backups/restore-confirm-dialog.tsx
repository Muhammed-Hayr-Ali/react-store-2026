// components/dashboard/backups/restore-confirm-dialog.tsx

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { LoaderCircleIcon, ShieldAlertIcon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DialogBody } from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { BACKUP_CONFIRM_PHRASE } from "@/lib/backup/constants"
import { getBackupErrorMessage } from "@/lib/backup/errors"

interface RestoreConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bundle: unknown
  mode: "upsert" | "replace"
  passphrase?: string
  onRestored: (result?: unknown) => void
}

interface ConfirmFormValues {
  phrase: string
}

async function readJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(`HTTP_${response.status}_NON_JSON`)
  }
}

export function RestoreConfirmDialog({
  open,
  onOpenChange,
  bundle,
  mode,
  passphrase,
  onRestored,
}: RestoreConfirmDialogProps) {
  const t = useTranslations("BackupsManagement")
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<ConfirmFormValues>({
    defaultValues: { phrase: "" },
    mode: "onChange",
  })

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    onOpenChange(nextOpen)
    if (!nextOpen) form.reset({ phrase: "" })
  }

  const handleConfirm = () => {
    if (!bundle || !form.formState.isValid) return

    startTransition(async () => {
      try {
        const trimmedPassphrase = passphrase?.trim()
        const response = await fetch("/api/v1/backup/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            confirm: form.getValues("phrase"),
            mode,
            bundle,
            ...(trimmedPassphrase ? { passphrase: trimmedPassphrase } : {}),
          }),
        })
        const data = await readJsonSafe(response)

        if (!response.ok || !data.ok) {
          const errorCode =
            typeof data.error === "string" ? data.error : "RESTORE_FAILED"
          throw new Error(errorCode)
        }

        form.reset({ phrase: "" })
        onOpenChange(false)
        onRestored(data.result)
        toast.success(t("RESTORE_SUCCESS"))
      } catch (error) {
        toast.error(getBackupErrorMessage(error, t, "RESTORE_ERROR"))
      }
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next || !isPending) handleOpenChange(next)
      }}
    >
      <AlertDialogContent
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="w-[calc(100vw-2rem)] flex max-h-[88dvh] max-w-md flex-col gap-2.5 overflow-hidden rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3"
      >
        <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
          <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
              <ShieldAlertIcon className="size-4" />
            </span>
            {t("CONFIRM_DIALOG_TITLE")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-muted-foreground">
            {t("CONFIRM_DIALOG_DESCRIPTION", { mode })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <DialogBody
          className="rounded-3xl bg-background"
          contentClassName="px-5 py-4"
        >
          <Controller
            name="phrase"
            control={form.control}
            rules={{
              required: t("CONFIRM_PHRASE_REQUIRED"),
              validate: (value) =>
                value === BACKUP_CONFIRM_PHRASE ||
                t("CONFIRM_PHRASE_MISMATCH"),
            }}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  htmlFor="confirm-restore-phrase"
                  className="text-xs text-muted-foreground"
                >
                  {t("TYPE_PHRASE_TO_CONFIRM")}{" "}
                  <span className="font-mono font-semibold text-foreground select-all">
                    {BACKUP_CONFIRM_PHRASE}
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id="confirm-restore-phrase"
                  disabled={isPending}
                  placeholder={BACKUP_CONFIRM_PHRASE}
                  autoComplete="off"
                  className="h-9 rounded-full border-0 bg-muted/60 px-3.5 font-mono text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </DialogBody>

        <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
          <AlertDialogCancel
            disabled={isPending}
            className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted"
          >
            {t("CANCEL_BUTTON")}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending || !form.formState.isValid}
            className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
          >
            {isPending && (
              <LoaderCircleIcon className="size-3.5 animate-spin" />
            )}
            {isPending ? t("RESTORING_BUTTON") : t("RESTORE_CONFIRM")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}