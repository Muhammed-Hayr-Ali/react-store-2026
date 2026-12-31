"use client"

/**
 * @file components/store/account/account/account-section.tsx
 * @role Customer account profile form with avatar crop/upload, account deletion,
 * @inputs creditCard: server-rendered credit status card.
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  BadgeCheckIcon,
  CalendarIcon,
  LogOutIcon,
  MailIcon,
  PhoneIcon,
  ShieldAlertIcon,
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
import { GENDER_VALUES, type GenderValue } from "@/lib/actions/account/schema"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { IconInput } from "@/components/ui/icon-input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { AccountSkeleton } from "./account-skeleton"
import { AvatarCropDialog } from "./avatar-crop-dialog"
import { RemoveAvatarDialog } from "./remove-avatar-dialog"

const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const LEGACY_DEFAULT_AVATAR = "/images/user.png"

function normalizeAvatarUrl(url?: string | null): string {
  const trimmed = (url ?? "").trim()
  if (!trimmed || trimmed === LEGACY_DEFAULT_AVATAR) return ""
  return trimmed
}

function normalizeGender(value?: string | null): GenderValue | null {
  if (value === "male" || value === "female") return value
  return null
}

function formatJoinedDate(
  createdAt: string | null | undefined,
  locale: string
): string | null {
  if (!createdAt) return null
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) return null
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed)
}

export function AccountSection({
  creditCard,
}: {
  creditCard?: React.ReactNode
}) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountManager")
  const locale = useLocale()
  const router = useRouter()
  const { user, rawUser } = useUser()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const serverAvatarUrl = normalizeAvatarUrl(rawUser?.avatar || user?.avatar)
  const currentEmail = (rawUser?.email ?? user?.email ?? "").trim()

  const rawUserRecord = rawUser as Record<string, unknown> | null | undefined
  const bannedAt =
    typeof rawUserRecord?.banned_at === "string"
      ? rawUserRecord.banned_at
      : null
  const banReason =
    typeof rawUserRecord?.ban_reason === "string"
      ? rawUserRecord.ban_reason
      : null

  const formattedJoinedDate = formatJoinedDate(rawUser?.created_at, locale)

  const [uploadedAvatarUrl, setUploadedAvatarUrl] = React.useState<
    string | undefined
  >(undefined)
  const [cropImageSrc, setCropImageSrc] = React.useState<string | null>(null)
  const [cropDialogOpen, setCropDialogOpen] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [confirmEmail, setConfirmEmail] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const avatarUrl =
    uploadedAvatarUrl !== undefined ? uploadedAvatarUrl : serverAvatarUrl

  const hasAvatar = avatarUrl.length > 0

  const isEmailConfirmed =
    currentEmail.length > 0 &&
    confirmEmail.trim().toLowerCase() === currentEmail.toLowerCase()

  const formValues: AccountInput = {
    firstName: rawUser?.first_name ?? "",
    lastName: rawUser?.last_name ?? "",
    phone: rawUser?.phone ?? "",
    gender: normalizeGender(rawUser?.gender),
  }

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

      setUploadedAvatarUrl(normalizeAvatarUrl(result.data.avatarUrl))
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

  function handleAvatarRemoved() {
    setErrorMessage(null)
    setUploadedAvatarUrl("")
    toast.success(t("AVATAR_REMOVED"))
    router.refresh()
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

  if (!user && !rawUser) return <AccountSkeleton />

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              {t("TITLE")}
            </h1>
            {rawUser?.status && (
              <Badge
                variant={
                  rawUser.status === "active" ? "secondary" : "destructive"
                }
                className="text-[11px]"
              >
                {t.has(`STATUS_${rawUser.status.toUpperCase()}` as never)
                  ? t(`STATUS_${rawUser.status.toUpperCase()}` as never)
                  : rawUser.status}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>{t("SUBTITLE")}</span>
            {formattedJoinedDate && (
              <span className="inline-flex items-center gap-1">
                <CalendarIcon className="size-3.5" />
                {t("MEMBER_SINCE", { date: formattedJoinedDate })}
              </span>
            )}
          </div>
        </div>

        <LogoutAlertDialog>
          <Button
            variant="destructive"
            type="button"
            size="sm"
            className="h-9 w-fit px-4 text-xs font-medium"
          >
            <LogOutIcon className="size-3.5" />
            <span>{t("LOGOUT")}</span>
          </Button>
        </LogoutAlertDialog>
      </div>

      {bannedAt && (
        <Alert variant="destructive">
          <ShieldAlertIcon className="size-4 shrink-0" />
          <AlertTitle className="text-xs font-semibold">
            {t("ACCOUNT_BANNED_TITLE")}
          </AlertTitle>
          <AlertDescription className="text-xs">
            {banReason || t("ACCOUNT_BANNED_DEFAULT_REASON")}
          </AlertDescription>
        </Alert>
      )}

      {creditCard}

      <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
        <FieldGroup className="gap-8">
          {errorMessage && (
            <Alert variant="destructive" className="relative pe-9">
              <AlertCircleIcon className="size-4 shrink-0" />
              <AlertDescription className="text-xs">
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
              <Avatar className="size-20 shrink-0 border border-border/70">
                <AvatarImage
                  src={hasAvatar ? avatarUrl : undefined}
                  alt={user?.name ?? ""}
                  className="object-cover"
                />
                <AvatarFallback className="bg-muted text-lg font-medium text-foreground">
                  {user?.initials ?? "U"}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 w-fit px-4 text-xs font-medium"
                  >
                    {isUploading ? (
                      <Spinner className="size-3.5" />
                    ) : (
                      <UploadIcon className="size-3.5" />
                    )}
                    <span>{t("CHOOSE_FILE_BUTTON")}</span>
                  </Button>

                  {hasAvatar && (
                    <RemoveAvatarDialog onSuccess={handleAvatarRemoved}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        className="h-9 w-fit px-3 text-xs font-medium text-destructive hover:bg-destructive/5 hover:text-destructive"
                      >
                        <Trash2Icon className="size-3.5" />
                        <span>{t("REMOVE_AVATAR_BUTTON")}</span>
                      </Button>
                    </RemoveAvatarDialog>
                  )}
                </div>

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
                tabIndex={-1}
                aria-hidden="true"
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
              name="phone"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  className="w-full min-w-0 gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor="phone" className="text-xs">
                      {t("PHONE_LABEL")}
                    </FieldLabel>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      {rawUser?.phone_verified && (
                        <BadgeCheckIcon className="size-3.5 text-emerald-600" />
                      )}
                      {rawUser?.phone_verified
                        ? t("VERIFIED")
                        : t("UNVERIFIED")}
                    </span>
                  </div>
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
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="email" className="text-xs">
                  {t("EMAIL_LABEL")}
                </FieldLabel>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  {rawUser?.email_verified && (
                    <BadgeCheckIcon className="size-3.5 text-emerald-600" />
                  )}
                  {rawUser?.email_verified
                    ? t("VERIFIED")
                    : t("UNVERIFIED")}
                </span>
              </div>
              <IconInput
                id="email"
                type="email"
                value={currentEmail}
                readOnly
                disabled
                className="h-9 w-full text-xs"
                prefixIcon={
                  <MailIcon className="size-4 text-muted-foreground" />
                }
              />
            </Field>

            <Controller
              name="gender"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  className="w-full min-w-0 gap-2.5"
                >
                  <FieldLabel htmlFor="gender" className="text-xs">
                    {t("GENDER_LABEL")}
                  </FieldLabel>
                  <Select
                    value={field.value ?? "unspecified"}
                    onValueChange={(val) =>
                      field.onChange(
                        val === "unspecified" ? null : (val as GenderValue)
                      )
                    }
                    disabled={isBusy}
                  >
                    <SelectTrigger id="gender" className="h-9 w-full text-xs">
                      <SelectValue placeholder={t("GENDER_PLACEHOLDER")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unspecified">
                        {t("GENDER_UNSPECIFIED")}
                      </SelectItem>
                      {GENDER_VALUES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {t(`GENDER_${item.toUpperCase()}` as never)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <ActionFieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>

          {errors.root && (
            <ActionFieldError errors={[{ message: errors.root.message }]} />
          )}

          <div>
            <Button
              type="submit"
              disabled={isBusy}
              className="h-9 w-full min-w-36 px-6 text-xs font-medium shadow-xs sm:w-fit"
            >
              {isSubmitting ? (
                <>
                  <Spinner className="size-3.5" />
                  <span>{t("SUBMITTING_BUTTON")}</span>
                </>
              ) : (
                t("SUBMIT_BUTTON")
              )}
            </Button>
          </div>
        </FieldGroup>
      </form>

      {/* قسم حذف الحساب */}
      <div className="flex flex-col gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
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
              className="h-9 w-fit shrink-0 px-4 text-xs font-medium"
            >
              {isDeleting ? (
                <Spinner className="size-3.5" />
              ) : (
                <Trash2Icon className="size-3.5" />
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
                className="h-9 px-4 text-xs font-medium"
              >
                {t("DELETE_CANCEL_BUTTON")}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleDeleteAccount}
                disabled={!isEmailConfirmed || isDeleting}
                className="h-9 px-4 text-xs font-medium"
              >
                {isDeleting && <Spinner className="size-3.5" />}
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