"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  ImageIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ActionFieldError } from "@/components/shared/action-field-error"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"

import type { AdminUserSummary } from "@/lib/actions/users/types"
import { updateUser } from "@/lib/actions/users/mutations/update-user"
import { updateUserSchema } from "@/lib/actions/users/schemas"
import { deleteBucketImages } from "@/lib/actions/storage"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { StorageImage } from "@/components/shared/storage-image"

type EditUserFormValues = z.infer<typeof updateUserSchema>

interface EditUserDialogProps {
  user: AdminUserSummary
  children?: React.ReactElement
  onSuccess?: (user: AdminUserSummary) => void
}

function parseStorageAvatar(
  avatarUrl: string | null | undefined
): { bucket: string; path: string } | null {
  if (!avatarUrl) return null
  const trimmed = avatarUrl.trim()
  if (!trimmed) return null

  const marker = "/storage/v1/object/public/"
  const idx = trimmed.indexOf(marker)
  if (idx === -1) return null

  const rest = trimmed
    .slice(idx + marker.length)
    .split(/[?#]/)[0]
    .replace(/^\/+/, "")

  const slashIdx = rest.indexOf("/")
  if (slashIdx <= 0) return null

  const bucket = rest.slice(0, slashIdx)
  let filePath = rest.slice(slashIdx + 1)

  try {
    filePath = decodeURIComponent(filePath)
  } catch {
    // Keep raw path if decoding fails
  }

  if (!bucket || !filePath) return null
  return { bucket, path: filePath }
}

export function EditUserDialog({
  user,
  children,
  onSuccess,
}: EditUserDialogProps) {
  const t = useTranslations("UsersManagement")
  const translateActionError = useActionErrorTranslator()
  const router = useRouter()
  const [isOpen, setIsOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isRemovingAvatar, setIsRemovingAvatar] = React.useState(false)

  const form = useForm<EditUserFormValues>({
    resolver: zodResolver(updateUserSchema),
    mode: "onChange",
    values: {
      userId: user.id,
      firstName: user.first_name ?? "",
      lastName: user.last_name ?? "",
      phoneNumber: user.phone ?? "",
      gender: user.gender ?? "",
      avatar: user.avatar ?? "",
      emailVerified: user.email_verified ?? false,
      phoneVerified: user.phone_verified ?? false,
    },
  })

  const {
    control,
    setValue,
    reset,
    watch,
    formState: { isSubmitting },
  } = form

  const avatarValue = watch("avatar")?.trim() || ""
  const isBusy = isSubmitting || isRemovingAvatar

  const handleRemoveAvatar = async () => {
    if (!avatarValue || isBusy) return
    setIsRemovingAvatar(true)
    setErrorMessage(null)

    try {
      const parsed = parseStorageAvatar(avatarValue)
      if (parsed) {
        const res = await deleteBucketImages({
          bucket: parsed.bucket,
          paths: [parsed.path],
        })
        if (!res.success) {
          toast.error(
            res.error
              ? translateActionError(res.error)
              : t("GENERIC_ERROR_TOAST")
          )
          return
        }
      }

      setValue("avatar", "", {
        shouldValidate: true,
        shouldDirty: true,
      })

      await updateUser({
        userId: user.id,
        avatar: null,
      })

      toast.success(t("AVATAR_REMOVED_SUCCESS"))
    } catch {
      toast.error(t("GENERIC_ERROR_TOAST"))
    } finally {
      setIsRemovingAvatar(false)
    }
  }

  async function onSubmit(data: EditUserFormValues) {
    setErrorMessage(null)
    const nextFirstName = data.firstName?.trim() || null
    const nextLastName = data.lastName?.trim() || null
    const nextPhone = data.phoneNumber?.trim() || null
    const nextGender = data.gender?.trim() || null
    const nextAvatar = data.avatar?.trim() || null
    const nextEmailVerified = Boolean(data.emailVerified)
    const nextPhoneVerified = Boolean(data.phoneVerified)

    const result = await updateUser({
      userId: data.userId,
      firstName: nextFirstName,
      lastName: nextLastName,
      phoneNumber: nextPhone,
      gender: nextGender,
      avatar: nextAvatar,
      emailVerified: nextEmailVerified,
      phoneVerified: nextPhoneVerified,
    })

    if (result.success) {
      const updatedUser: AdminUserSummary = {
        ...user,
        first_name: nextFirstName,
        last_name: nextLastName,
        phone: nextPhone,
        gender: nextGender,
        avatar: nextAvatar,
        email_verified: nextEmailVerified,
        phone_verified: nextPhoneVerified,
        updated_at: new Date().toISOString(),
      }
      toast.success(t("USER_UPDATED_SUCCESS"))
      onSuccess?.(updatedUser)
      setIsOpen(false)
      router.refresh()
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, messages]) => {
        form.setError(field as keyof EditUserFormValues, {
          message: messages[0],
        })
      })
      return
    }

    setErrorMessage(
      result.error === "PERMISSION_DENIED"
        ? t("PERMISSION_DENIED_ERROR")
        : result.error
          ? translateActionError(result.error)
          : t("FAILED_TO_UPDATE_USER")
    )
  }

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation()
    void form.handleSubmit(onSubmit)(event)
  }

  const handleOpenChange = (open: boolean) => {
    if (!open && isBusy) return
    setIsOpen(open)
    if (!open) {
      reset()
      setErrorMessage(null)
    }
  }

  const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 gap-1.5 px-3 text-xs"
    >
      <PencilIcon className="size-3.5" />
      <span>{t("EDIT_USER_ACTION")}</span>
    </Button>
  )

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{triggerNode}</DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isBusy) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isBusy) event.preventDefault()
        }}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <PencilIcon className="size-4 text-primary" />
            </span>
            {t("EDIT_USER_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("EDIT_USER_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={handleFormSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {errorMessage && (
              <Alert variant="destructive" className="relative pe-9">
                <AlertCircleIcon className="size-4 shrink-0" />
                <AlertTitle className="text-xs font-semibold">
                  {t("ALERT_TITLE")}
                </AlertTitle>
                <AlertDescription className="text-destructive-foreground/90 text-xs">
                  {errorMessage}
                </AlertDescription>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="absolute inset-e-3 top-3 cursor-pointer text-muted-foreground hover:text-foreground"
                  aria-label={t("DISMISS_ALERT_SR")}
                >
                  <XIcon className="size-4" />
                </button>
              </Alert>
            )}

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/70 p-3">
              <div className="flex items-center gap-3">
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted/40">
                  {avatarValue ? (
                    <StorageImage
                      src={avatarValue}
                      bucket="avatars"
                      alt={t("AVATAR_LABEL")}
                      nativeImg
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="size-5 text-muted-foreground" />
                  )}
                </div>{" "}
                <div className="space-y-0.5">
                  <p className="text-xs font-medium">{t("AVATAR_LABEL")}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {avatarValue ? t("AVATAR_READY") : t("AVATAR_EMPTY")}
                  </p>
                </div>
              </div>

              {avatarValue && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void handleRemoveAvatar()}
                  disabled={isBusy}
                  title={t("REMOVE_AVATAR_BUTTON")}
                  aria-label={t("REMOVE_AVATAR_BUTTON")}
                  className="size-8 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  {isRemovingAvatar ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <Trash2Icon className="size-4" />
                  )}
                </Button>
              )}
            </div>

            <FieldGroup className="gap-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="firstName"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="edit-user-firstname"
                        className="text-xs"
                      >
                        {t("FIRST_NAME_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        id="edit-user-firstname"
                        autoComplete="off"
                        disabled={isBusy}
                        placeholder={t("FIRST_NAME_PLACEHOLDER")}
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <ActionFieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="lastName"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="edit-user-lastname"
                        className="text-xs"
                      >
                        {t("LAST_NAME_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        id="edit-user-lastname"
                        autoComplete="off"
                        disabled={isBusy}
                        placeholder={t("LAST_NAME_PLACEHOLDER")}
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <ActionFieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="phoneNumber"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="edit-user-phone" className="text-xs">
                        {t("PHONE_NUMBER_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        id="edit-user-phone"
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        autoComplete="off"
                        disabled={isBusy}
                        placeholder="+963992058010"
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <ActionFieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="gender"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="edit-user-gender"
                        className="text-xs"
                      >
                        {t("GENDER_LABEL")}
                      </FieldLabel>
                      <Select
                        value={field.value || "none"}
                        onValueChange={(val) =>
                          field.onChange(val === "none" ? "" : val)
                        }
                        disabled={isBusy}
                      >
                        <SelectTrigger
                          id="edit-user-gender"
                          className="h-9 w-full text-xs"
                          aria-invalid={fieldState.invalid}
                        >
                          <SelectValue
                            placeholder={t("SELECT_GENDER_PLACEHOLDER")}
                          />
                        </SelectTrigger>
                        <SelectContent className="text-xs">
                          <SelectItem value="none">
                            {t("GENDER_NONE")}
                          </SelectItem>
                          <SelectItem value="male">
                            {t("GENDER_MALE")}
                          </SelectItem>
                          <SelectItem value="female">
                            {t("GENDER_FEMALE")}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      {fieldState.invalid && (
                        <ActionFieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="emailVerified"
                  control={control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel
                        htmlFor="edit-user-email-verified"
                        className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/70 px-3 text-xs transition-colors hover:bg-muted/40 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                      >
                        <Checkbox
                          id="edit-user-email-verified"
                          checked={Boolean(field.value)}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                          disabled={isBusy}
                        />
                        {t("EMAIL_VERIFIED_LABEL")}
                      </FieldLabel>
                    </Field>
                  )}
                />

                <Controller
                  name="phoneVerified"
                  control={control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel
                        htmlFor="edit-user-phone-verified"
                        className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/70 px-3 text-xs transition-colors hover:bg-muted/40 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                      >
                        <Checkbox
                          id="edit-user-phone-verified"
                          checked={Boolean(field.value)}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                          disabled={isBusy}
                        />
                        {t("PHONE_VERIFIED_LABEL")}
                      </FieldLabel>
                    </Field>
                  )}
                />
              </div>
            </FieldGroup>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => handleOpenChange(false)}
              className="h-9 w-full text-xs sm:w-auto"
            >
              {t("DISCARD_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isBusy}
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {isSubmitting && <Spinner className="size-3.5" />}
              {isSubmitting ? t("SAVING_BUTTON") : t("SAVE_CHANGES_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
