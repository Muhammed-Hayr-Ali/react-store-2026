"use client"

/**
 * @file components/dashboard/categories/delete-category-dialog.tsx
 * @description Confirms and deletes a storefront category, with optional storage image cleanup.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { LoaderCircleIcon, Trash2Icon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DialogBody } from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { deleteCategory } from "@/lib/actions/categories"
import type { Category } from "@/lib/actions/categories"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface DeleteCategoryDialogProps {
  category: Category | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: (category: Category) => void
  children?: React.ReactNode
}

interface DeleteCategoryFormValues {
  confirmName: string
  deleteImage: boolean
}

export function DeleteCategoryDialog({
  category,
  open,
  onOpenChange,
  onDeleted,
  children,
}: DeleteCategoryDialogProps) {
  const t = useTranslations("CategoriesManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()
  const form = useForm<DeleteCategoryFormValues>({
    defaultValues: { confirmName: "", deleteImage: true },
    mode: "onChange",
  })

  const hasCategoryImage = Boolean(category?.image_url?.trim())

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    onOpenChange(nextOpen)
    if (!nextOpen) form.reset({ confirmName: "", deleteImage: true })
  }

  const handleDelete = () => {
    if (!category || !form.formState.isValid) return

    const shouldDeleteImage =
      hasCategoryImage && form.getValues("deleteImage")

    startTransition(async () => {
      try {
        const result = await deleteCategory({
          id: category.id,
          deleteImage: shouldDeleteImage,
        })
        if (!result.success) {
          toast.error(
            result.error
              ? translateActionError(result.error)
              : t("DELETE_ERROR")
          )
          return
        }

        form.reset({ confirmName: "", deleteImage: true })
        onOpenChange(false)
        onDeleted(category)
        toast.success(t("DELETE_SUCCESS"))
      } catch {
        toast.error(t("DELETE_ERROR"))
      }
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(open) => {
        if (open || !isPending) handleOpenChange(open)
      }}
    >
      {children && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      {category && (
        <AlertDialogContent
          className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3"
          onEscapeKeyDown={(event) => {
            if (isPending) event.preventDefault()
          }}
        >
          <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
            <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
                <Trash2Icon className="size-4" />
              </span>
              {t("DELETE_DIALOG_TITLE")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {t("DELETE_DIALOG_DESCRIPTION")}{" "}
              <span className="font-semibold text-foreground">
                {category.name}
              </span>
              . {t("DELETE_DIALOG_WARNING")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <DialogBody
            className="rounded-3xl bg-background"
            contentClassName="space-y-3.5 px-5 py-4"
          >
            <Controller
              name="confirmName"
              control={form.control}
              rules={{
                required: t("CATEGORY_NAME_CONFIRMATION_REQUIRED"),
                validate: (value) =>
                  value === category.name ||
                  t("CATEGORY_NAME_CONFIRMATION_MISMATCH"),
              }}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="confirm-category-name"
                    className="text-xs text-muted-foreground"
                  >
                    {t("TYPE_CATEGORY_NAME_TO_CONFIRM")}{" "}
                    <span className="font-semibold text-foreground select-all">
                      {category.name}
                    </span>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="confirm-category-name"
                    disabled={isPending}
                    placeholder={t("CONFIRM_CATEGORY_NAME_PLACEHOLDER")}
                    autoComplete="off"
                    className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {hasCategoryImage && (
              <Controller
                name="deleteImage"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel
                      htmlFor="delete-category-image"
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-xs"
                    >
                      <span>{t("DELETE_IMAGE_CHECKBOX")}</span>
                      <Switch
                        id="delete-category-image"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isPending}
                      />
                    </FieldLabel>
                  </Field>
                )}
              />
            )}
          </DialogBody>

          <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <AlertDialogCancel disabled={isPending} className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted">
              {t("CANCEL_BUTTON")}
            </AlertDialogCancel>

            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending || !form.formState.isValid}
              className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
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