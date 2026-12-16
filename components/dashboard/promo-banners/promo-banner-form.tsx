"use client"

/**
 * @file components/dashboard/promo-banners/promo-banner-form-sheet.tsx
 * @role Streamlined create/edit modal form for managing storefront promotional banners in the admin dashboard.
 *
 * Overview & Responsibilities:
 * - Renders a `BottomSheet` on mobile and a `Dialog` on desktop via `useIsMobile()`, keeping
 *   the modal open during active mutations (`isPending`).
 * - Validates bilingual banner content, call-to-action details, visibility schedule, and
 *   priority with React Hook Form and Zod (`createPromoBannerSchema`).
 * - Integrates `BucketImagePicker` (`promo-banners` bucket) for cropping/uploading WebP images,
 *   selecting existing bucket assets, or deleting bucket images, alongside direct URL input and `image_alt`.
 * - Persists changes via `createPromoBanner` or `updatePromoBanner` and notifies the parent via `onSaved`.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useLocale, useTranslations } from "next-intl"
import { addYears, format, parseISO, startOfToday } from "date-fns"
import { ar as arabicDateLocale, enUS } from "date-fns/locale"
import { toast } from "sonner"
import {
  CalendarIcon,
  LoaderCircleIcon,
  MegaphoneIcon,
  XIcon,
} from "lucide-react"

import { BucketImagePicker } from "@/components/shared/bucket-image-picker"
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
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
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
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  createPromoBanner,
  updatePromoBanner,
} from "@/lib/actions/promo-banners"
import type {
  CreatePromoBannerValues,
  PromoBanner,
} from "@/lib/actions/promo-banners"
import { createPromoBannerSchema } from "@/lib/actions/promo-banners/schemas"
import { useIsMobile } from "@/hooks/use-mobile"

interface PromoBannerFormSheetProps {
  open: boolean
  banner: PromoBanner | null
  onOpenChange: (open: boolean) => void
  onSaved: (banner: PromoBanner) => void
  trigger?: React.ReactElement
}

interface PromoBannerFormState {
  title: string
  title_ar: string
  subtitle: string
  subtitle_ar: string
  badge_text: string
  badge_text_ar: string
  cta_label: string
  cta_label_ar: string
  cta_href: string
  image_url: string
  image_alt: string
  priority: number
  is_active: boolean
  starts_at: string
  ends_at: string
}

const emptyFormState: PromoBannerFormState = {
  title: "",
  title_ar: "",
  subtitle: "",
  subtitle_ar: "",
  badge_text: "",
  badge_text_ar: "",
  cta_label: "",
  cta_label_ar: "",
  cta_href: "",
  image_url: "",
  image_alt: "",
  priority: 0,
  is_active: true,
  starts_at: "",
  ends_at: "",
}

function toDateTimeLocal(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ""
  const pad = (part: number) => String(part).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function makeFormState(banner: PromoBanner | null): PromoBannerFormState {
  if (!banner) return emptyFormState

  return {
    title: banner.title,
    title_ar: banner.title_ar ?? "",
    subtitle: banner.subtitle ?? "",
    subtitle_ar: banner.subtitle_ar ?? "",
    badge_text: banner.badge_text ?? "",
    badge_text_ar: banner.badge_text_ar ?? "",
    cta_label: banner.cta_label ?? "",
    cta_label_ar: banner.cta_label_ar ?? "",
    cta_href: banner.cta_href ?? "",
    image_url: banner.image_url ?? "",
    image_alt: banner.image_alt ?? "",
    priority: banner.priority,
    is_active: banner.is_active,
    starts_at: toDateTimeLocal(banner.starts_at),
    ends_at: toDateTimeLocal(banner.ends_at),
  }
}

interface ScheduleDatePickerProps {
  id: string
  value: string | null | undefined
  onChange: (value: string) => void
  placeholder: string
  clearLabel: string
  invalid?: boolean
  disabled?: boolean
}

function ScheduleDatePicker({
  id,
  value,
  onChange,
  placeholder,
  clearLabel,
  invalid = false,
  disabled = false,
}: ScheduleDatePickerProps) {
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)

  const minDate = startOfToday()
  const maxDate = addYears(minDate, 10)

  const datePart = value ? value.split("T")[0] : ""
  const timePart = value && value.includes("T") ? value.split("T")[1] : "00:00"
  const parsedDate = datePart ? parseISO(datePart) : undefined
  const validDate =
    parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate : undefined

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (!disabled) setOpen(nextOpen)
      }}
    >
      <div className="relative">
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid}
            className={`h-9 w-full justify-start gap-2 px-3 text-xs font-normal ${
              validDate ? "pe-8" : "text-muted-foreground"
            }`}
          >
            <CalendarIcon className="size-3.5 shrink-0" />
            {validDate ? format(validDate, "d/M/yyyy") : placeholder}
          </Button>
        </PopoverTrigger>
        {validDate && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={clearLabel}
            className="absolute inset-e-1 top-1/2 z-10 size-6 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={(event) => {
              event.stopPropagation()
              onChange("")
              setOpen(false)
            }}
          >
            <XIcon className="size-3.5" />
          </Button>
        )}
      </div>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          defaultMonth={validDate}
          captionLayout="dropdown"
          startMonth={minDate}
          endMonth={maxDate}
          disabled={[{ before: minDate }, { after: maxDate }]}
          selected={validDate}
          onSelect={(date) => {
            onChange(date ? `${format(date, "yyyy-MM-dd")}T${timePart}` : "")
            setOpen(false)
          }}
          locale={locale === "ar" ? arabicDateLocale : enUS}
          dir={locale === "ar" ? "rtl" : "ltr"}
        />
      </PopoverContent>
    </Popover>
  )
}

export function PromoBannerFormSheet({
  open,
  banner,
  onOpenChange,
  onSaved,
  trigger,
}: PromoBannerFormSheetProps) {
  const isMobile = useIsMobile()
  const t = useTranslations("PromoBannersManagement")
  const errorT = useTranslations("ActionErrors")
  const [isPending, startTransition] = React.useTransition()
  const form = useForm<
    import("@/lib/actions/promo-banners").CreatePromoBannerInput,
    unknown,
    CreatePromoBannerValues
  >({
    resolver: zodResolver(createPromoBannerSchema),
    mode: "onChange",
    defaultValues: emptyFormState,
  })
  const { control, reset, setValue, handleSubmit: handleFormSubmit } = form
  const values = useWatch({ control })
  const isEditing = Boolean(banner)

  React.useEffect(() => {
    if (open) reset(makeFormState(banner))
  }, [banner, open, reset])

  const handleImageChange = (nextUrl: string | null) => {
    setValue("image_url", nextUrl ?? "", {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  const handlePickerError = React.useCallback(
    (_errorCode: string, translatedMessage: string) => {
      toast.error(translatedMessage)
    },
    []
  )

  const handleSubmit = (formValues: CreatePromoBannerValues): void => {
    startTransition(async () => {
      const result =
        banner && isEditing
          ? await updatePromoBanner({ ...formValues, id: banner.id })
          : await createPromoBanner(formValues)

      if (!result.success) {
        toast.error(errorT(getActionErrorKey(result.error)))
        return
      }

      onSaved(result.data)
      onOpenChange(false)
      toast.success(isEditing ? t("UPDATE_SUCCESS") : t("CREATE_SUCCESS"))
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isPending) onOpenChange(nextOpen)
  }

  const textField = (
    name:
      | "title"
      | "title_ar"
      | "subtitle"
      | "subtitle_ar"
      | "badge_text"
      | "badge_text_ar"
      | "cta_label"
      | "cta_label_ar"
      | "cta_href"
      | "image_url"
      | "image_alt",
    label: string,
    placeholder: string,
    options: { dir?: "rtl" | "ltr"; multiline?: boolean } = {}
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`promo-banner-${name}`} className="text-xs">
            {label}
          </FieldLabel>
          {options.multiline ? (
            <Textarea
              {...field}
              value={field.value ?? ""}
              id={`promo-banner-${name}`}
              dir={options.dir}
              placeholder={placeholder}
              disabled={isPending}
              className="min-h-18 resize-y text-xs"
              aria-invalid={fieldState.invalid}
            />
          ) : (
            <Input
              {...field}
              value={field.value ?? ""}
              id={`promo-banner-${name}`}
              dir={options.dir}
              placeholder={placeholder}
              disabled={isPending}
              className="h-9 text-xs"
              aria-invalid={fieldState.invalid}
            />
          )}
          {fieldState.invalid && fieldState.error?.message && (
            <FieldError
              errors={[
                { ...fieldState.error, message: t(fieldState.error.message) },
              ]}
            />
          )}
        </Field>
      )}
    />
  )

  const imagePrefix =
    values.title?.trim() || values.title_ar?.trim() || "promo-banner"

  const formFieldsContent = (
    <FieldGroup className="space-y-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        {textField("title", t("TITLE_EN_LABEL"), t("TITLE_EN_PLACEHOLDER"))}
        {textField("title_ar", t("TITLE_AR_LABEL"), t("TITLE_AR_PLACEHOLDER"), {
          dir: "rtl",
        })}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {textField(
          "subtitle",
          t("SUBTITLE_EN_LABEL"),
          t("SUBTITLE_EN_PLACEHOLDER"),
          { multiline: true }
        )}
        {textField(
          "subtitle_ar",
          t("SUBTITLE_AR_LABEL"),
          t("SUBTITLE_AR_PLACEHOLDER"),
          { dir: "rtl", multiline: true }
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {textField(
          "badge_text",
          t("BADGE_EN_LABEL"),
          t("BADGE_EN_PLACEHOLDER")
        )}
        {textField(
          "badge_text_ar",
          t("BADGE_AR_LABEL"),
          t("BADGE_AR_PLACEHOLDER"),
          { dir: "rtl" }
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {textField(
          "cta_label",
          t("CTA_LABEL_EN"),
          t("CTA_LABEL_EN_PLACEHOLDER")
        )}
        {textField(
          "cta_label_ar",
          t("CTA_LABEL_AR"),
          t("CTA_LABEL_AR_PLACEHOLDER"),
          { dir: "rtl" }
        )}
      </div>

      {textField("cta_href", t("CTA_HREF_LABEL"), t("CTA_HREF_PLACEHOLDER"), {
        dir: "ltr",
      })}

      <div className="grid gap-3.5 sm:grid-cols-2">
        <Controller
          name="priority"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="promo-banner-priority" className="text-xs">
                {t("PRIORITY_LABEL")}
              </FieldLabel>
              <Input
                {...field}
                id="promo-banner-priority"
                type="number"
                step="1"
                value={String(field.value ?? 0)}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  field.onChange(event.target.value)
                }
                disabled={isPending}
                className="h-9 text-xs"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && fieldState.error?.message && (
                <FieldError
                  errors={[
                    {
                      ...fieldState.error,
                      message: t(fieldState.error.message),
                    },
                  ]}
                />
              )}
            </Field>
          )}
        />

        <Controller
          name="is_active"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel
                htmlFor="promo-banner-active"
                className="mt-5.5 flex h-9 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/70 px-3 text-xs"
              >
                {t("ACTIVE_LABEL")}
                <Switch
                  id="promo-banner-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isPending}
                />
              </FieldLabel>
            </Field>
          )}
        />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {(
          [
            ["starts_at", t("STARTS_AT_LABEL")],
            ["ends_at", t("ENDS_AT_LABEL")],
          ] as const
        ).map(([name, label]) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  htmlFor={`promo-banner-${name}`}
                  className="text-xs"
                >
                  {label}
                </FieldLabel>
                <ScheduleDatePicker
                  id={`promo-banner-${name}`}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={label}
                  clearLabel={t("CANCEL_BUTTON")}
                  invalid={fieldState.invalid}
                  disabled={isPending}
                />
                {fieldState.invalid && fieldState.error?.message && (
                  <FieldError
                    errors={[
                      {
                        ...fieldState.error,
                        message: t(fieldState.error.message),
                      },
                    ]}
                  />
                )}
              </Field>
            )}
          />
        ))}
      </div>

      <div className="space-y-3 border-t border-border/60 pt-4">
        <div>
          <p className="text-xs font-medium text-foreground">
            {t("MEDIA_SECTION")}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t("MEDIA_DESCRIPTION")}
          </p>
        </div>

        <BucketImagePicker
          bucket="promo-banners"
          value={values.image_url || null}
          onChange={handleImageChange}
          prefix={imagePrefix}
          cropOptions={{
            width: 800,
            height: 450,
            maxSize: 800,
            quality: 0.82,
            fileNamePrefix: imagePrefix,
          }}
          label={t("IMAGE_URL_LABEL")}
          onError={handlePickerError}
        />

        <div className="grid gap-3.5 sm:grid-cols-2">
          {textField(
            "image_url",
            t("IMAGE_URL_LABEL"),
            t("IMAGE_URL_PLACEHOLDER"),
            { dir: "ltr" }
          )}
          {textField(
            "image_alt",
            t("IMAGE_ALT_LABEL"),
            t("IMAGE_ALT_PLACEHOLDER")
          )}
        </div>
      </div>
    </FieldGroup>
  )

  const defaultTrigger = (
    <Button type="button" size="sm" className="h-8 gap-1.5 text-xs">
      <MegaphoneIcon className="size-3.5" />
      {t("CREATE_BANNER")}
    </Button>
  )

  const footerActions = (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => onOpenChange(false)}
        disabled={isPending}
        className="h-9 text-xs"
      >
        {t("CANCEL_BUTTON")}
      </Button>
      <Button
        type="submit"
        disabled={isPending || !form.formState.isValid}
        className="h-9 gap-1.5 text-xs"
      >
        {isPending && <LoaderCircleIcon className="size-3.5 animate-spin" />}
        {isPending ? t("SAVING_BUTTON") : t("SAVE_BUTTON")}
      </Button>
    </>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger render={trigger ?? defaultTrigger} />
        <BottomSheetContent className="max-h-[90dvh] gap-0 p-0">
          <BottomSheetHeader className="border-b border-border/60 px-5 py-4 pe-12">
            <BottomSheetTitle className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-secondary">
                <MegaphoneIcon className="size-4 text-primary" />
              </span>
              {isEditing ? t("FORM_EDIT_TITLE") : t("FORM_CREATE_TITLE")}
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs text-muted-foreground">
              {isEditing
                ? t("FORM_EDIT_DESCRIPTION")
                : t("FORM_CREATE_DESCRIPTION")}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <form
            onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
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
      <DialogTrigger asChild>{trigger ?? defaultTrigger}</DialogTrigger>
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
              <MegaphoneIcon className="size-4 text-primary" />
            </span>
            {isEditing ? t("FORM_EDIT_TITLE") : t("FORM_CREATE_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {isEditing
              ? t("FORM_EDIT_DESCRIPTION")
              : t("FORM_CREATE_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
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