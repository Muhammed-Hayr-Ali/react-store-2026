"use client"

/**
 * @file components/store/account/account/account-section.tsx
 * @role Customer account profile form with avatar crop/upload, account deletion,
 * @inputs None (no props).
 * @outputs Rendered JSX.
 *
 * client validation, inline field bindings, and destructive alert management.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  MailIcon,
  PhoneIcon,
  Trash2Icon,
  UploadIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import { APP_ROUTES } from "@/lib/config/app-routes"
import { useUser } from "@/lib/context/user-context"
import {
  accountSchema,
  deleteAccount,
  updateAccount,
  uploadAvatar,
  type AccountInput,
} from "@/lib/actions/account"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { IconInput } from "@/components/ui/icon-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Spinner } from "@/components/ui/spinner"
import { ActionFieldError } from "@/components/shared/action-field-error"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { formatPhoneDisplay, normalizePhoneInput } from "@/lib/utils/phone"
import { AvatarCropDialog } from "./avatar-crop-dialog"

const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const DEFAULT_AVATAR = "/images/user.png"

export function AccountSection() {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountManager")
  const router = useRouter()
  const { user, rawUser } = useUser()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const serverAvatarUrl = rawUser?.avatar || user?.avatar || DEFAULT_AVATAR
  const currentEmail = (rawUser?.email ?? user?.email ?? "").trim()

  const [uploadedAvatarUrl, setUploadedAvatarUrl] = React.useState<
    string | null
  >(null)
  const [cropImageSrc, setCropImageSrc] = React.useState<string | null>(null)
  const [cropDialogOpen, setCropDialogOpen] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [confirmEmail, setConfirmEmail] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const avatarUrl =
    uploadedAvatarUrl && uploadedAvatarUrl !== serverAvatarUrl
      ? uploadedAvatarUrl
      : serverAvatarUrl

  const isEmailConfirmed =
    currentEmail.length > 0 &&
    confirmEmail.trim().toLowerCase() === currentEmail.toLowerCase()

  const formValues = React.useMemo<AccountInput>(
    () => ({
      firstName: rawUser?.first_name ?? "",
      lastName: rawUser?.last_name ?? "",
      phone: rawUser?.phone ?? "",
    }),
    [rawUser?.first_name, rawUser?.last_name, rawUser?.phone]
  )

  const form = useForm<AccountInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: formValues,
    values: formValues,
  })

  const {
    formState: { isSubmitting, errors },
  } = form

  function handleDeleteDialogChange(nextOpen: boolean) {
    if (isDeleting) return
    setDeleteDialogOpen(nextOpen)
    if (!nextOpen) {
      setConfirmEmail("")
    }
  }

  function handleCropDialogChange(nextOpen: boolean) {
    if (isUploading) return
    setCropDialogOpen(nextOpen)
    if (!nextOpen && cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc)
      setCropImageSrc(null)
    }
  }

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setErrorMessage(t("INVALID_IMAGE_TYPE"))
      return
    }

    setErrorMessage(null)

    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc)
    }

    const objectUrl = URL.createObjectURL(file)
    setCropImageSrc(objectUrl)
    setCropDialogOpen(true)
  }

  async function handleCroppedAvatarConfirm(croppedFile: File) {
    if (croppedFile.size > MAX_AVATAR_BYTES) {
      setErrorMessage(t("IMAGE_TOO_LARGE"))
      handleCropDialogChange(false)
      return
    }

    setErrorMessage(null)
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.set("avatar", croppedFile)
      formData.set("currentAvatarUrl", avatarUrl)

      const result = await uploadAvatar(formData)
      if (!result.success) {
        if (
          result.error === "VALIDATION_ERROR" &&
          result.fieldErrors?.avatar?.[0]
        ) {
          setErrorMessage(t(result.fieldErrors.avatar[0]))
          return
        }
        setErrorMessage(
          result.error
            ? tErrors(getActionErrorKey(result.error))
            : tErrors("GENERIC_ERROR")
        )
        return
      }

      setUploadedAvatarUrl(result.data.avatarUrl)
      toast.success(t("AVATAR_UPDATED"))
      router.refresh()
    } catch {
      setErrorMessage(tErrors("GENERIC_ERROR"))
    } finally {
      setIsUploading(false)
      setCropDialogOpen(false)
      if (cropImageSrc) {
        URL.revokeObjectURL(cropImageSrc)
        setCropImageSrc(null)
      }
    }
  }

  async function onSubmit(data: AccountInput) {
    setErrorMessage(null)

    const result = await updateAccount(data)
    if (result.success) {
      toast.success(t("SAVED_SUCCESS"))
      router.refresh()
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        form.setError(field as keyof AccountInput, {
          message: msgs[0],
        })
      })
      return
    }

    setErrorMessage(
      result.error
        ? tErrors(getActionErrorKey(result.error))
        : tErrors("GENERIC_ERROR")
    )
  }

  async function handleDeleteAccount(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault()
    if (!isEmailConfirmed || isDeleting) return

    setErrorMessage(null)
    setIsDeleting(true)

    try {
      const result = await deleteAccount()
      if (!result.success) {
        setDeleteDialogOpen(false)
        setErrorMessage(
          result.error
            ? tErrors(getActionErrorKey(result.error))
            : tErrors("GENERIC_ERROR")
        )
        return
      }

      setDeleteDialogOpen(false)
      toast.success(t("ACCOUNT_DELETED"))
      router.refresh()
      router.replace(APP_ROUTES.HOME)
    } catch {
      setDeleteDialogOpen(false)
      setErrorMessage(tErrors("GENERIC_ERROR"))
    } finally {
      setIsDeleting(false)
    }
  }

  const isBusy = isSubmitting || isUploading || isDeleting

  return (
    <div className="flex w-full flex-col gap-9">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>{" "}
          <p className="text-xs font-medium text-muted-foreground">
            {t("SUBTITLE")}
          </p>
        </div>

        <LogoutAlertDialog>
          <Button variant="outline" size="sm" className="h-9 px-4 text-xs">
            {t("LOGOUT")}
          </Button>
        </LogoutAlertDialog>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
        <FieldGroup className="gap-8">
          {errorMessage && (
            <Alert variant="destructive" className="relative pe-9">
              <AlertCircleIcon className="size-4 shrink-0" />
              <AlertDescription className="text-destructive-foreground/90 text-xs">
                {errorMessage}
              </AlertDescription>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="absolute inset-e-3 top-1.5 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
              >
                <XIcon className="size-4" />
                <span className="sr-only">{t("DISMISS_ALERT_SR")}</span>
              </button>
            </Alert>
          )}

          <div className="flex flex-col gap-3.5">
            <FieldLabel htmlFor="avatar-upload" className="text-xs">
              {t("AVATAR_LABEL")}
            </FieldLabel>

            <div className="flex flex-wrap items-center gap-5">
              <Avatar className="size-20 shrink-0 border border-border/60">
                <AvatarImage src={avatarUrl} alt={user?.name ?? ""} />
                <AvatarFallback className="text-sm font-normal">
                  {user?.initials ?? "U"}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 w-fit px-4 text-xs"
                >
                  {isUploading ? (
                    <Spinner className="me-1.5 size-3.5" />
                  ) : (
                    <UploadIcon className="me-1.5 size-3.5" />
                  )}
                  <span>{t("CHOOSE_FILE_BUTTON")}</span>
                </Button>

                <FieldDescription className="text-xs">
                  {t("AVATAR_DESCRIPTION")}
                </FieldDescription>
              </div>

              <input
                ref={fileInputRef}
                id="avatar-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleAvatarChange}
                className="sr-only"
              />
            </div>
          </div>

          <FieldSeparator />

          <div className="grid w-full grid-cols-1 gap-x-7 gap-y-7 sm:grid-cols-2">
            <Controller
              name="firstName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  className="w-full min-w-0 gap-2.5"
                >
                  <FieldLabel htmlFor="firstName" className="text-xs">
                    {t("FIRST_NAME_LABEL")}
                  </FieldLabel>
                  <IconInput
                    {...field}
                    id="firstName"
                    type="text"
                    placeholder={t("FIRST_NAME_PLACEHOLDER")}
                    aria-invalid={fieldState.invalid}
                    autoComplete="given-name"
                    className="h-9 w-full text-xs"
                    disabled={isBusy}
                    prefixIcon={
                      <UserIcon className="size-4 text-muted-foreground" />
                    }
                  />
                  {fieldState.invalid && (
                    <ActionFieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="lastName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  className="w-full min-w-0 gap-2.5"
                >
                  <FieldLabel htmlFor="lastName" className="text-xs">
                    {t("LAST_NAME_LABEL")}
                  </FieldLabel>
                  <IconInput
                    {...field}
                    id="lastName"
                    type="text"
                    placeholder={t("LAST_NAME_PLACEHOLDER")}
                    aria-invalid={fieldState.invalid}
                    autoComplete="family-name"
                    className="h-9 w-full text-xs"
                    disabled={isBusy}
                  />
                  {fieldState.invalid && (
                    <ActionFieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="phone"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  className="w-full min-w-0 gap-2.5"
                >
                  <FieldLabel htmlFor="phone" className="text-xs">
                    {t("PHONE_LABEL")}
                  </FieldLabel>
                  <IconInput
                    {...field}
                    id="phone"
                    type="tel"
                    dir="ltr"
                    value={formatPhoneDisplay(field.value ?? "")}
                    onChange={(e) => {
                      field.onChange(normalizePhoneInput(e.target.value))
                    }}
                    placeholder={t("PHONE_PLACEHOLDER")}
                    aria-invalid={fieldState.invalid}
                    autoComplete="tel"
                    className="h-9 w-full text-xs"
                    disabled={isBusy}
                    prefixIcon={
                      <PhoneIcon className="size-4 text-muted-foreground" />
                    }
                  />
                  {fieldState.invalid && (
                    <ActionFieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Field className="w-full min-w-0 gap-2.5">
              <FieldLabel htmlFor="email" className="text-xs">
                {t("EMAIL_LABEL")}
              </FieldLabel>
              <IconInput
                id="email"
                type="email"
                value={currentEmail}
                readOnly
                disabled
                className="h-9 w-full bg-muted/30 text-xs"
                prefixIcon={
                  <MailIcon className="size-4 text-muted-foreground" />
                }
              />
            </Field>
          </div>

          {errors.root && (
            <ActionFieldError errors={[{ message: errors.root.message }]} />
          )}

          <div className="pt-3">
            <Button
              type="submit"
              disabled={isBusy}
              className="h-9 w-fit min-w-36 px-6 text-xs font-medium uppercase shadow-xs"
            >
              {isSubmitting ? (
                <>
                  <Spinner className="me-2 size-3.5" />
                  <span>{t("SUBMITTING_BUTTON")}</span>
                </>
              ) : (
                t("SUBMIT_BUTTON")
              )}
            </Button>
          </div>
        </FieldGroup>
      </form>

      <FieldSeparator />

      {/* قسم حذف الحساب */}
      <div className="flex flex-col gap-3">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-destructive">
            {t("DELETE_ACCOUNT_TITLE")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("DELETE_ACCOUNT_DESCRIPTION")}
          </p>
        </div>

        <AlertDialog
          open={deleteDialogOpen}
          onOpenChange={handleDeleteDialogChange}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy}
              className="h-9 w-fit px-4 text-xs"
            >
              {isDeleting ? (
                <Spinner className="me-1.5 size-3.5" />
              ) : (
                <Trash2Icon className="me-1.5 size-3.5" />
              )}
              <span>{t("DELETE_ACCOUNT_BUTTON")}</span>
            </Button>
          </AlertDialogTrigger>

          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("DELETE_CONFIRM_TITLE")}</AlertDialogTitle>
              <AlertDialogDescription className="text-xs">
                {t("DELETE_CONFIRM_DESCRIPTION", { email: currentEmail })}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <Field className="gap-2 py-1">
              <FieldLabel htmlFor="confirmDeleteEmail" className="text-xs">
                {t("DELETE_CONFIRM_EMAIL_LABEL")}
              </FieldLabel>
              <IconInput
                id="confirmDeleteEmail"
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={currentEmail || t("EMAIL_LABEL")}
                autoComplete="off"
                className="h-9 w-full text-xs"
                disabled={isDeleting}
                prefixIcon={
                  <MailIcon className="size-4 text-muted-foreground" />
                }
              />
            </Field>

            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={isDeleting}
                className="h-9 px-4 text-xs"
              >
                {t("DELETE_CANCEL_BUTTON")}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleDeleteAccount}
                disabled={!isEmailConfirmed || isDeleting}
                className="h-9 px-4 text-xs"
              >
                {isDeleting && <Spinner className="me-1.5 size-3.5" />}
                <span>{t("DELETE_CONFIRM_BUTTON")}</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <AvatarCropDialog
        imageSrc={cropImageSrc}
        open={cropDialogOpen}
        isSaving={isUploading}
        onOpenChange={handleCropDialogChange}
        onConfirm={handleCroppedAvatarConfirm}
      />
    </div>
  )
}
