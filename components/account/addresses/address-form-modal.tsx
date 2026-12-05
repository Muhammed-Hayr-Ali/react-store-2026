/**
 * @file components/account/addresses/address-form-modal.tsx
 * @role Responsive Dialog / mobile BottomSheet form component for creating or updating
 *       a user delivery address with client validation, inline field bindings, and
 *       destructive alert management.
 * @inputs trigger, address, onSuccess
 * @outputs Rendered JSX.
 */
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, type UseFormReturn } from "react-hook-form"
import {
  AlertCircleIcon,
  Building2Icon,
  MapPinIcon,
  PhoneIcon,
  TagIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { IconInput } from "@/components/ui/icon-input"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { ActionFieldError } from "@/components/shared/action-field-error"
import { createAddress, updateAddress } from "@/lib/actions/addresses"
import {
  addressSchema,
  type AddressFormInput,
  type AddressInput,
} from "@/lib/actions/addresses/schema"
import { getActionErrorKey } from "@/lib/actions/error-keys"

export interface EditableAddress extends Partial<AddressFormInput> {
  id: string
}

interface AddressFormModalProps {
  trigger: React.ReactNode
  address?: EditableAddress | null
  onSuccess?: () => void
}

function useIsMobile(breakpointPx = 640) {
  const query = `(max-width: ${breakpointPx - 1}px)`

  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    },
    [query]
  )

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

interface AddressFormFieldsProps {
  formId: string
  form: UseFormReturn<AddressFormInput>
  isDefault: boolean
  onDefaultChange: (checked: boolean) => void
  onSubmit: (values: AddressFormInput) => Promise<void>
  errorMessage: string | null
  onDismissError: () => void
  t: ReturnType<typeof useTranslations<"Addresses">>
}

function AddressFormFields({
  formId,
  form,
  isDefault,
  onDefaultChange,
  onSubmit,
  errorMessage,
  onDismissError,
  t,
}: AddressFormFieldsProps) {
  const {
    formState: { isSubmitting, errors },
  } = form

  return (
    <form id={formId} onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup>
        {errorMessage && (
          <Alert variant="destructive" className="relative pe-9">
            <AlertCircleIcon className="size-4 shrink-0" />
            <AlertDescription className="text-destructive-foreground/90 text-xs">
              {errorMessage}
            </AlertDescription>
            <button
              type="button"
              onClick={onDismissError}
              className="absolute inset-e-3 top-1.5 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
            >
              <XIcon className="size-4" />
              <span className="sr-only">{t("DISMISS_ALERT_SR")}</span>
            </button>
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* label Field */}
          <Controller
            name="label"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-label" className="text-xs">
                  {t("LABEL")}
                </FieldLabel>
                <IconInput
                  {...field}
                  value={field.value ?? ""}
                  id="address-label"
                  type="text"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
                  prefixIcon={
                    <TagIcon className="size-4 text-muted-foreground" />
                  }
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* recipient_name Field */}
          <Controller
            name="recipient_name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-recipient" className="text-xs">
                  {t("RECIPIENT_NAME")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="address-recipient"
                  type="text"
                  autoComplete="name"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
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
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* phone Field */}
          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-phone" className="text-xs">
                  {t("PHONE")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="address-phone"
                  type="tel"
                  dir="ltr"
                  autoComplete="tel"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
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

          {/* city Field */}
          <Controller
            name="city"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-city" className="text-xs">
                  {t("CITY")}
                </FieldLabel>
                <Input
                  {...field}
                  id="address-city"
                  type="text"
                  autoComplete="address-level2"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* area Field */}
          <Controller
            name="area"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-area" className="text-xs">
                  {t("AREA")}
                </FieldLabel>
                <IconInput
                  {...field}
                  value={field.value ?? ""}
                  id="address-area"
                  type="text"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
                  prefixIcon={
                    <MapPinIcon className="size-4 text-muted-foreground" />
                  }
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* building_details Field */}
          <Controller
            name="building_details"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="address-building" className="text-xs">
                  {t("BUILDING_DETAILS")}
                </FieldLabel>
                <IconInput
                  {...field}
                  value={field.value ?? ""}
                  id="address-building"
                  type="text"
                  aria-invalid={fieldState.invalid}
                  className="h-9 text-xs"
                  disabled={isSubmitting}
                  prefixIcon={
                    <Building2Icon className="size-4 text-muted-foreground" />
                  }
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        {/* street_address Field */}
        <Controller
          name="street_address"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="address-street" className="text-xs">
                {t("STREET_ADDRESS")}
              </FieldLabel>
              <Input
                {...field}
                id="address-street"
                type="text"
                autoComplete="street-address"
                aria-invalid={fieldState.invalid}
                className="h-9 text-xs"
                disabled={isSubmitting}
              />
              {fieldState.invalid && (
                <ActionFieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />

        {/* is_default Field */}
        <Field orientation="horizontal" className="pt-1">
          <Checkbox
            id="address-is-default"
            checked={isDefault}
            disabled={isSubmitting}
            onCheckedChange={(checked) => onDefaultChange(checked === true)}
          />
          <FieldLabel
            htmlFor="address-is-default"
            className="cursor-pointer text-xs font-normal"
          >
            {t("IS_DEFAULT")}
          </FieldLabel>
        </Field>

        {errors.root && (
          <ActionFieldError errors={[{ message: errors.root.message }]} />
        )}
      </FieldGroup>
    </form>
  )
}

export function AddressFormModal({
  trigger,
  address,
  onSuccess,
}: AddressFormModalProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Addresses")
  const router = useRouter()

  const [open, setOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isDefault, setIsDefault] = React.useState<boolean>(
    Boolean(address?.is_default)
  )
  const isMobile = useIsMobile()

  const isEditing = Boolean(address?.id)
  const title = isEditing ? t("EDIT_TITLE") : t("ADD_NEW")
  const formId = address?.id
    ? `address-form-${address.id}`
    : "address-form-create"

  const form = useForm<AddressFormInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      id: address?.id,
      label: address?.label ?? "",
      recipient_name: address?.recipient_name ?? "",
      phone: address?.phone ?? "",
      city: address?.city ?? "",
      area: address?.area ?? "",
      street_address: address?.street_address ?? "",
      building_details: address?.building_details ?? "",
      latitude: address?.latitude ?? null,
      longitude: address?.longitude ?? null,
      is_default: address?.is_default ?? false,
    },
  })

  const { isSubmitting } = form.formState

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    setErrorMessage(null)
    if (nextOpen) {
      const nextIsDefault = Boolean(address?.is_default)
      setIsDefault(nextIsDefault)
      form.reset({
        id: address?.id,
        label: address?.label ?? "",
        recipient_name: address?.recipient_name ?? "",
        phone: address?.phone ?? "",
        city: address?.city ?? "",
        area: address?.area ?? "",
        street_address: address?.street_address ?? "",
        building_details: address?.building_details ?? "",
        latitude: address?.latitude ?? null,
        longitude: address?.longitude ?? null,
        is_default: nextIsDefault,
      })
    }
  }

  const handleDefaultChange = (checked: boolean) => {
    setIsDefault(checked)
    form.setValue("is_default", checked, { shouldDirty: true })
  }

  async function onSubmit(values: AddressFormInput) {
    setErrorMessage(null)

    const payload: AddressInput = {
      ...values,
      is_default: isDefault,
    }

    const result =
      isEditing && address?.id
        ? await updateAddress({ ...payload, id: address.id })
        : await createAddress(payload)

    if (result.success) {
      setOpen(false)
      router.refresh()
      onSuccess?.()
      return
    }

    const failure = result as {
      error?: string
      fieldErrors?: Record<string, string[]>
    }

    if (failure.error === "VALIDATION_ERROR" && failure.fieldErrors) {
      Object.entries(failure.fieldErrors).forEach(([field, msgs]) => {
        if (msgs[0]) {
          form.setError(field as keyof AddressFormInput, {
            message: msgs[0],
          })
        }
      })
      return
    }

    setErrorMessage(
      failure.error
        ? tErrors(getActionErrorKey(failure.error))
        : tErrors("GENERIC_ERROR")
    )
  }

  const fields = (
    <AddressFormFields
      formId={formId}
      form={form}
      isDefault={isDefault}
      onDefaultChange={handleDefaultChange}
      onSubmit={onSubmit}
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage(null)}
      t={t}
    />
  )

  const sheetFooter = (
    <div className="flex w-full items-center gap-2.5">
      <Button
        type="button"
        variant="outline"
        disabled={isSubmitting}
        onClick={() => setOpen(false)}
        className="h-10  px-4"
      >
        {t("CANCEL")}
      </Button>
      <Button
        type="submit"
        form={formId}
        disabled={isSubmitting}
        className="h-10 flex-1 px-4 font-semibold shadow-sm"
      >
        {isSubmitting ? (
          <>
            <Spinner className="me-2 size-4" />
            <span>{isEditing ? t("SAVE_CHANGES") : t("SAVE")}</span>
          </>
        ) : (
          <span>{isEditing ? t("SAVE_CHANGES") : t("SAVE")}</span>
        )}
      </Button>
    </div>
  )

  const dialogFooter = (
    <div className="flex w-full items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        disabled={isSubmitting}
        onClick={() => setOpen(false)}
      >
        {t("CANCEL")}
      </Button>
      <Button type="submit" form={formId} disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Spinner className="me-2 size-3.5" />
            <span>{isEditing ? t("SAVE_CHANGES") : t("SAVE")}</span>
          </>
        ) : (
          <span>{isEditing ? t("SAVE_CHANGES") : t("SAVE")}</span>
        )}
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{trigger}</BottomSheetTrigger>
        <BottomSheetContent ariaLabel={title}>
          <BottomSheetHeader>
            <h2>{title}</h2>
          </BottomSheetHeader>
          <BottomSheetBody>{fields}</BottomSheetBody>
          <BottomSheetFooter>{sheetFooter}</BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {fields}
        <DialogFooter>{dialogFooter}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}