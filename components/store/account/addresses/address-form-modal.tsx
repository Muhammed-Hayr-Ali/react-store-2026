"use client"

/**
 * @file components/store/account/addresses/address-form-modal.tsx
 * @role Reusable delivery address create/update form without surrounding wrapper or modal chrome.
 * @inputs address?: AddressRow | null, defaultIsDefault?: boolean, onSuccess?: (address: AddressRow) => void, onCancel?: () => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  Building2Icon,
  MapIcon,
  MapPinIcon,
  PhoneIcon,
  SignpostIcon,
  TagIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import {
  addressSchema,
  createAddress,
  updateAddress,
  type AddressFormInput,
  type AddressInput,
  type AddressRow,
} from "@/lib/actions/addresses"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { SUPPORTED_COUNTRIES } from "@/lib/config/app_config"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { IconInput } from "@/components/ui/icon-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Spinner } from "@/components/ui/spinner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ActionFieldError } from "@/components/shared/action-field-error"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { formatPhoneDisplay, normalizePhoneInput } from "@/lib/utils/phone"
import { StorageImage } from "@/components/shared/storage-image"

export interface AddressFormProps {
  address?: AddressRow | null
  defaultIsDefault?: boolean
  onSuccess?: (address: AddressRow) => void
  onCancel?: () => void
}

const DEFAULT_COUNTRY = "Syrian Arab Republic"

export function AddressForm({
  address,
  defaultIsDefault = false,
  onSuccess,
  onCancel,
}: AddressFormProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Addresses")
  const locale = useLocale()
  const router = useRouter()

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const dir = locale === "ar" ? "rtl" : "ltr"
  const isEditing = Boolean(address?.id)

  const formValues = React.useMemo<AddressFormInput>(
    () => ({
      label: address?.label ?? "",
      recipient_name: address?.recipient_name ?? "",
      phone: address?.phone ?? "",
      country: address?.country ?? DEFAULT_COUNTRY,
      city: address?.city ?? "",
      area: address?.area ?? "",
      street_address: address?.street_address ?? "",
      building_details: address?.building_details ?? "",
      latitude: address?.latitude ?? null,
      longitude: address?.longitude ?? null,
      is_default: address?.is_default ?? defaultIsDefault,
    }),
    [
      address?.area,
      address?.building_details,
      address?.city,
      address?.country,
      address?.is_default,
      address?.label,
      address?.latitude,
      address?.longitude,
      address?.phone,
      address?.recipient_name,
      address?.street_address,
      defaultIsDefault,
    ]
  )

  const form = useForm<AddressFormInput, unknown, AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: formValues,
    values: formValues,
  })

  const {
    formState: { isSubmitting, errors },
  } = form

  async function onSubmit(data: AddressInput) {
    if (isSubmitting) return
    setErrorMessage(null)

    const result =
      isEditing && address?.id
        ? await updateAddress(address.id, data)
        : await createAddress(data)

    if (result.success) {
      toast.success(isEditing ? t("UPDATE_SUCCESS") : t("CREATE_SUCCESS"))
      router.refresh()
      onSuccess?.(result.data)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        const firstMsg = msgs?.[0]
        if (firstMsg) {
          form.setError(field as keyof AddressFormInput, {
            message: firstMsg,
          })
        }
      })
      return
    }

    setErrorMessage(
      result.error
        ? tErrors(getActionErrorKey(result.error))
        : tErrors("GENERIC_ERROR")
    )
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-6">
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

        <div className="grid w-full grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
          <Controller
            name="label"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="label" className="text-xs">
                  {t("LABEL_LABEL")}
                </FieldLabel>
                <IconInput
                  id="label"
                  type="text"
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder={t("LABEL_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  className="h-9 w-full text-xs"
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

          <Controller
            name="recipient_name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="recipient_name" className="text-xs">
                  {t("RECIPIENT_NAME_LABEL")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="recipient_name"
                  type="text"
                  placeholder={t("RECIPIENT_NAME_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  autoComplete="name"
                  className="h-9 w-full text-xs"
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

          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="phone" className="text-xs">
                  {t("PHONE_LABEL")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  value={formatPhoneDisplay(field.value ?? "")}
                  onChange={(e) => {
                    field.onChange(normalizePhoneInput(e.target.value))
                  }}
                  placeholder={t("PHONE_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  autoComplete="tel"
                  className="h-9 w-full text-xs"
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

          <Controller
            name="country"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="country" className="text-xs">
                  {t("COUNTRY_LABEL")}
                </FieldLabel>
                <Select
                  dir={dir}
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    id="country"
                    aria-invalid={fieldState.invalid}
                    className="w-full text-xs"
                  >
                    <SelectValue placeholder={t("COUNTRY_PLACEHOLDER")} />
                  </SelectTrigger>
                  <SelectContent dir={dir} className="rounded-xl">
                    {SUPPORTED_COUNTRIES.map((country) => (
                      <SelectItem
                        key={country.id}
                        value={country.name}
                        className="cursor-pointer text-xs"
                      >
                        <span className="flex items-center gap-2">
                          <StorageImage
                            src={country.flag}
                            alt={country.name}
                            width={16}
                            height={12}
                            nativeImg
                            unoptimized
                            className="h-3 w-4 rounded-xs object-cover"
                          />
                          <span>
                            {locale === "ar" ? country.name_ar : country.name}
                          </span>
                        </span>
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

          <Controller
            name="city"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="city" className="text-xs">
                  {t("CITY_LABEL")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="city"
                  type="text"
                  placeholder={t("CITY_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  autoComplete="address-level2"
                  className="h-9 w-full text-xs"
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

          <Controller
            name="area"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="area" className="text-xs">
                  {t("AREA_LABEL")}
                </FieldLabel>
                <IconInput
                  id="area"
                  type="text"
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder={t("AREA_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  autoComplete="address-level3"
                  className="h-9 w-full text-xs"
                  disabled={isSubmitting}
                  prefixIcon={
                    <MapIcon className="size-4 text-muted-foreground" />
                  }
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="street_address"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2 sm:col-span-2"
              >
                <FieldLabel htmlFor="street_address" className="text-xs">
                  {t("STREET_ADDRESS_LABEL")}
                </FieldLabel>
                <IconInput
                  {...field}
                  id="street_address"
                  type="text"
                  placeholder={t("STREET_ADDRESS_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  autoComplete="street-address"
                  className="h-9 w-full text-xs"
                  disabled={isSubmitting}
                  prefixIcon={
                    <SignpostIcon className="size-4 text-muted-foreground" />
                  }
                />
                {fieldState.invalid && (
                  <ActionFieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="building_details"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="w-full min-w-0 gap-2"
              >
                <FieldLabel htmlFor="building_details" className="text-xs">
                  {t("BUILDING_DETAILS_LABEL")}
                </FieldLabel>
                <IconInput
                  id="building_details"
                  type="text"
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder={t("BUILDING_DETAILS_PLACEHOLDER")}
                  aria-invalid={fieldState.invalid}
                  className="h-9 w-full text-xs"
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

        <Controller
          name="is_default"
          control={form.control}
          render={({ field }) => (
            <Field className="gap-1.5 rounded-xl border border-border/70 bg-muted/30 p-4">
              <label
                htmlFor="is_default"
                className="flex w-fit cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="is_default"
                  checked={Boolean(field.value)}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                  onBlur={field.onBlur}
                  disabled={isSubmitting}
                />
                <span>{t("IS_DEFAULT_LABEL")}</span>
              </label>
              <FieldDescription className="ps-6.5 text-xs">
                {t("IS_DEFAULT_DESCRIPTION")}
              </FieldDescription>
            </Field>
          )}
        />

        {errors.root && (
          <ActionFieldError errors={[{ message: errors.root.message }]} />
        )}

        <div className="flex w-full items-center gap-3 pt-1">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-9 min-w-0 flex-1 px-4 text-xs font-medium shadow-xs sm:w-fit sm:min-w-36 sm:flex-initial sm:px-6"
          >
            {isSubmitting ? (
              <>
                <Spinner className="size-3.5" />
                <span>{t("SUBMITTING_BUTTON")}</span>
              </>
            ) : isEditing ? (
              t("UPDATE_SUBMIT_BUTTON")
            ) : (
              t("CREATE_SUBMIT_BUTTON")
            )}
          </Button>

          {onCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onCancel}
              className="h-9 min-w-0 flex-1 px-4 text-xs sm:w-fit sm:flex-initial"
            >
              {t("CANCEL_BUTTON")}
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  )
}
