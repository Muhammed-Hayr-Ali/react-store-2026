"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { LoaderCircleIcon } from "lucide-react"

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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { deleteStoreSetting } from "@/lib/actions/settings/mutations/update-settings"
import type { StoreSettingItem } from "@/lib/actions/settings/types"

interface DeleteSettingDialogProps {
  setting: StoreSettingItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: (setting: StoreSettingItem) => void
}

export function DeleteSettingDialog({
  setting,
  open,
  onOpenChange,
  onDeleted,
}: DeleteSettingDialogProps) {
  const t = useTranslations("SettingsManagement")
  const errorT = useTranslations("ActionErrors")
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<{ confirmKey: string }>({
    defaultValues: { confirmKey: "" },
    mode: "onChange",
  })

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    onOpenChange(nextOpen)
    if (!nextOpen) form.reset({ confirmKey: "" })
  }

  const handleDelete = () => {
    if (!setting || !form.formState.isValid) return

    startTransition(async () => {
      const result = await deleteStoreSetting(setting.key)
      if (!result.success) {
        toast.error(errorT(getActionErrorKey(result.error)))
        return
      }

      form.reset({ confirmKey: "" })
      onOpenChange(false)
      onDeleted(setting)
      toast.success(t("DELETE_SUCCESS"))
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || !isPending) handleOpenChange(nextOpen)
      }}
    >
      {setting && (
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (isPending) event.preventDefault()
          }}
        >
          <AlertDialogHeader className="text-start">
            <AlertDialogTitle className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {t("DELETE_DIALOG_TITLE")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {t("DELETE_DIALOG_DESC")}{" "}
              <span className="font-mono font-semibold text-foreground">
                {setting.key}
              </span>
              . {t("DELETE_DIALOG_WARNING")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <Controller
            name="confirmKey"
            control={form.control}
            rules={{
              required: t("CONFIRM_KEY_REQUIRED"),
              validate: (val) =>
                val === setting.key || t("CONFIRM_KEY_MISMATCH"),
            }}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  htmlFor="confirm-setting-key"
                  className="text-xs text-muted-foreground"
                >
                  {t("TYPE_KEY_TO_CONFIRM")}{" "}
                  <span className="font-mono font-semibold text-foreground select-all">
                    {setting.key}
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id="confirm-setting-key"
                  dir="ltr"
                  disabled={isPending}
                  autoComplete="off"
                  className="h-9 font-mono text-xs"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending} className="h-9 text-xs">
              {t("CANCEL_BUTTON")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending || !form.formState.isValid}
              className="h-9 gap-1.5 text-xs"
            >
              {isPending && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              {isPending ? t("DELETING_BUTTON") : t("DELETE_CONFIRM")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}