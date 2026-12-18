"use client"

/**
 * @file components/dashboard/users/create-user.tsx
 * @description Provides the create form for admin user accounts, matching CategoryForm design and data handling.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, UserPlusIcon, Wand2Icon } from "lucide-react"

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
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { AdminUserSummary } from "@/lib/actions/users/types"
import { createUser } from "@/lib/actions/users/mutations/create-user"
import { createUserSchema } from "@/lib/actions/users/schemas"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { useIsMobile } from "@/hooks/use-mobile"

type CreateUserFormValues = z.infer<typeof createUserSchema>

interface CreateUserProps {
  children?: React.ReactElement
  onSuccess?: (user: AdminUserSummary) => void
}

const PASSWORD_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*"

const emptyFormState: CreateUserFormValues = {
  email: "",
  password: "",
  firstName: "",
  lastName: "",
  phoneNumber: "",
  gender: "",
}

function generatePassword(length = 12) {
  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(
    bytes,
    (value) => PASSWORD_CHARS[value % PASSWORD_CHARS.length]
  ).join("")
}

export function CreateUser({ children, onSuccess }: CreateUserProps) {
  const isMobile = useIsMobile()
  const t = useTranslations("UsersManagement")
  const translateActionError = useActionErrorTranslator()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    mode: "onChange",
    defaultValues: emptyFormState,
  })

  const {
    control,
    reset,
    setValue,
    setError,
    handleSubmit: handleFormSubmit,
  } = form

  React.useEffect(() => {
    if (!open) return
    reset(emptyFormState)
  }, [open, reset])

  const handleGeneratePassword = () => {
    setValue("password", generatePassword(), {
      shouldValidate: true,
      shouldDirty: true,
    })
    toast.success(t("PASSWORD_GENERATED_SUCCESS"))
  }

  const handleSubmit = (formValues: CreateUserFormValues) => {
    startTransition(async () => {
      try {
        const result = await createUser({
          ...formValues,
          firstName: formValues.firstName?.trim() || null,
          lastName: formValues.lastName?.trim() || null,
          phoneNumber: formValues.phoneNumber?.trim() || null,
          gender: formValues.gender?.trim() || null,
        })

        if (!result.success) {
          if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
            Object.entries(result.fieldErrors).forEach(([field, messages]) => {
              setError(field as keyof CreateUserFormValues, {
                message: messages[0],
              })
            })
            return
          }

          const message =
            result.error === "PERMISSION_DENIED"
              ? t("PERMISSION_DENIED_ERROR")
              : result.error
                ? translateActionError(result.error)
                : t("FAILED_TO_CREATE_USER")
          toast.error(message)
          return
        }

        const createdUser: AdminUserSummary = result.data ?? {
          id: "",
          email: formValues.email,
          first_name: formValues.firstName?.trim() || null,
          last_name: formValues.lastName?.trim() || null,
          phone: formValues.phoneNumber?.trim() || null,
          gender: formValues.gender?.trim() || null,
          avatar: null,
          status: "active",
          ban_reason: null,
          banned_at: null,
          email_verified: true,
          phone_verified: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          roles: [],
        }

        onSuccess?.(createdUser)
        setOpen(false)
        toast.success(t("USER_CREATED_SUCCESS"))
        router.refresh()
      } catch {
        toast.error(t("FAILED_TO_CREATE_USER"))
      }
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isPending) setOpen(nextOpen)
  }

  const formFieldsContent = (
    <FieldGroup className="space-y-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Controller
          name="email"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="create-user-email" className="text-xs">
                {t("EMAIL_LABEL")} <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                {...field}
                id="create-user-email"
                type="email"
                dir="ltr"
                autoComplete="off"
                placeholder={t("EMAIL_PLACEHOLDER")}
                disabled={isPending}
                className="h-9 text-xs"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="password"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="create-user-password" className="text-xs">
                {t("PASSWORD_LABEL")}
              </FieldLabel>
              <div className="relative flex items-center">
                <Input
                  {...field}
                  id="create-user-password"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t("PASSWORD_PLACEHOLDER")}
                  disabled={isPending}
                  className="h-9 ps-9 pe-3 font-mono text-xs rtl:ps-3 rtl:pe-9"
                  aria-invalid={fieldState.invalid}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={handleGeneratePassword}
                  title={t("GENERATE_PASSWORD_TITLE")}
                  aria-label={t("GENERATE_PASSWORD_TITLE")}
                  className="absolute inset-s-1 size-7 cursor-pointer text-muted-foreground hover:text-primary"
                >
                  <Wand2Icon className="size-3.5" />
                </Button>
              </div>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <Controller
          name="firstName"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="create-user-firstname" className="text-xs">
                {t("FIRST_NAME_LABEL")}
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                id="create-user-firstname"
                autoComplete="off"
                placeholder={t("FIRST_NAME_PLACEHOLDER")}
                disabled={isPending}
                className="h-9 text-xs"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="lastName"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="create-user-lastname" className="text-xs">
                {t("LAST_NAME_LABEL")}
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                id="create-user-lastname"
                autoComplete="off"
                placeholder={t("LAST_NAME_PLACEHOLDER")}
                disabled={isPending}
                className="h-9 text-xs"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              <FieldLabel htmlFor="create-user-phone" className="text-xs">
                {t("PHONE_NUMBER_LABEL")}
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                id="create-user-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                autoComplete="off"
                placeholder="+963992058010"
                disabled={isPending}
                className="h-9 text-xs"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="gender"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="create-user-gender" className="text-xs">
                {t("GENDER_LABEL")}
              </FieldLabel>
              <Select
                value={field.value || "none"}
                onValueChange={(value) =>
                  field.onChange(value === "none" ? "" : value)
                }
                disabled={isPending}
              >
                <SelectTrigger
                  id="create-user-gender"
                  className="h-9 w-full text-xs"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder={t("SELECT_GENDER_PLACEHOLDER")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("GENDER_NONE")}</SelectItem>
                  <SelectItem value="male">{t("GENDER_MALE")}</SelectItem>
                  <SelectItem value="female">{t("GENDER_FEMALE")}</SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </div>
    </FieldGroup>
  )

  const defaultTrigger = (
    <Button type="button" size="sm" className="h-8 gap-1.5 text-xs">
      <UserPlusIcon className="size-3.5" />
      {t("CREATE_USER_BUTTON")}
    </Button>
  )

  const footerActions = (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => handleOpenChange(false)}
        disabled={isPending}
        className="h-9 text-xs"
      >
        {t("DISCARD_BUTTON")}
      </Button>
      <Button
        type="submit"
        disabled={isPending}
        className="h-9 gap-1.5 text-xs"
      >
        {isPending && <LoaderCircleIcon className="size-3.5 animate-spin" />}
        {isPending ? t("SAVING_BUTTON") : t("SAVE_USER_BUTTON")}
      </Button>
    </>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger render={children ?? defaultTrigger} />
        <BottomSheetContent className="max-h-[90dvh] gap-0 p-0">
          <BottomSheetHeader className="border-b border-border/60 px-5 py-4 pe-12">
            <BottomSheetTitle className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-secondary">
                <UserPlusIcon className="size-4 text-primary" />
              </span>
              {t("CREATE_USER_TITLE")}
            </BottomSheetTitle>
            <BottomSheetDescription>
              {t("CREATE_USER_DESCRIPTION")}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <form
            noValidate
            onSubmit={(event) => {
              event.stopPropagation()
              void handleFormSubmit(handleSubmit)(event)
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <BottomSheetBody className="flex-1 overflow-y-auto px-5 py-4">
              {formFieldsContent}
            </BottomSheetBody>

            <BottomSheetFooter className="flex-row justify-end border-t border-border/60 px-5 py-3.5">
              {footerActions}
            </BottomSheetFooter>
          </form>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children ?? defaultTrigger}</DialogTrigger>
      <DialogContent
        onInteractOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="flex max-h-[88dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-6 py-4 pe-12 text-start">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary">
              <UserPlusIcon className="size-4 text-primary" />
            </span>
            {t("CREATE_USER_TITLE")}
          </DialogTitle>
          <DialogDescription>
            {t("CREATE_USER_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={(event) => {
            event.stopPropagation()
            void handleFormSubmit(handleSubmit)(event)
          }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {formFieldsContent}
          </div>

          <DialogFooter className="shrink-0 flex-row justify-end border-t border-border/60 px-6 py-4">
            {footerActions}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}