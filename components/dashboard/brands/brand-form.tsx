"use client"

/**
 * @file components/dashboard/brands/brand-form-sheet.tsx
 * @role Streamlined create/edit dialog form for managing storefront brands in the admin dashboard.
 *
 * Overview & Responsibilities:
 * - Renders a responsive `Dialog` (full-height with comfortable margins on mobile, centered modal on desktop),
 *   keeping the modal open during active mutations (`isPending`).
 * - Validates brand fields with React Hook Form and Zod, automatically deriving `slug` and
 *   `image_alt` from `name` unless customized by the user.
 * - Integrates `BucketImagePicker` (`brands` bucket) for cropping/uploading WebP images, selecting
 *   existing bucket assets, or deleting bucket images, alongside direct URL input and `image_alt`.
 * - Persists changes via `createBrand` or `updateBrand` and notifies the parent via `onSaved`.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import slugify from "slugify"
import { LoaderCircleIcon, TagsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { BucketImagePicker } from "@/components/shared/bucket-image-picker"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { createBrand, updateBrand } from "@/lib/actions/brands"
import type { BrandRecord } from "@/lib/actions/brands/types"
import type { BrandFormValues as BrandInput } from "@/lib/actions/brands/schemas"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface BrandFormSheetProps {
  open: boolean
  brand: BrandRecord | null
  brandImages?: string[]
  onOpenChange: (open: boolean) => void
  onSaved: (brand: BrandRecord) => void
  trigger?: React.ReactElement
}

interface BrandFormState {
  name: string
  name_ar: string
  slug: string
  description: string
  description_ar: string
  image_url: string
  image_alt: string
  sort_order: string
  is_active: boolean
}

const emptyFormState: BrandFormState = {
  name: "",
  name_ar: "",
  slug: "",
  description: "",
  description_ar: "",
  image_url: "",
  image_alt: "",
  sort_order: "0",
  is_active: true,
}

function makeFormState(brand: BrandRecord | null): BrandFormState {
  return {
    name: brand?.name ?? "",
    name_ar: brand?.name_ar ?? "",
    slug: brand?.slug ?? "",
    description: brand?.description ?? "",
    description_ar: brand?.description_ar ?? "",
    image_url: brand?.image_url ?? "",
    image_alt: brand?.image_alt ?? "",
    sort_order: String(brand?.sort_order ?? 0),
    is_active: brand?.is_active ?? true,
  }
}

export function BrandFormSheet({
  open,
  brand,
  onOpenChange,
  onSaved,
  trigger,
}: BrandFormSheetProps) {
  const t = useTranslations("BrandsManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()

  const formSchema = React.useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(1, t("BRAND_NAME_REQUIRED_ERROR"))
          .max(255, t("BRAND_NAME_TOO_LONG_ERROR")),
        name_ar: z.string().trim().max(255, t("BRAND_NAME_TOO_LONG_ERROR")),
        slug: z
          .string()
          .trim()
          .min(1, t("BRAND_SLUG_REQUIRED_ERROR"))
          .max(255, t("BRAND_SLUG_TOO_LONG_ERROR"))
          .regex(
            /^[a-z0-9-]+$/,
            "Slug must be lowercase alphanumeric with hyphens"
          ),
        description: z.string(),
        description_ar: z.string(),
        image_url: z.string().trim().max(508, t("INVALID_IMAGE_URL_ERROR")),
        image_alt: z.string().max(255, t("BRAND_IMAGE_ALT_TOO_LONG_ERROR")),
        sort_order: z
          .string()
          .refine(
            (value) => value.trim() === "" || Number.isInteger(Number(value)),
            t("INVALID_SORT_ORDER_ERROR")
          ),
        is_active: z.boolean(),
      }),
    [t]
  )

  const form = useForm<BrandFormState>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: emptyFormState,
  })

  const { control, reset, setValue, handleSubmit: handleFormSubmit } = form
  const values = useWatch({ control })
  const editedFields = React.useRef({ slug: false, imageAlt: false })
  const isEditing = Boolean(brand)

  React.useEffect(() => {
    if (!open) return
    reset(makeFormState(brand))
    editedFields.current = { slug: false, imageAlt: false }
  }, [brand, open, reset])

  const handleNameChange = (name: string) => {
    const generatedValue = slugify(name, { lower: true, strict: true })
    setValue("name", name, { shouldValidate: true, shouldDirty: true })

    if (!editedFields.current.slug) {
      setValue("slug", generatedValue, {
        shouldValidate: true,
        shouldDirty: true,
      })
    }
    if (!editedFields.current.imageAlt) {
      setValue("image_alt", generatedValue, {
        shouldValidate: true,
        shouldDirty: true,
      })
    }
  }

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

  const handleSubmit = (formValues: BrandFormState) => {
    const input: BrandInput = {
      name: formValues.name,
      name_ar: formValues.name_ar || null,
      slug: formValues.slug,
      description: formValues.description.trim() || null,
      description_ar: formValues.description_ar.trim() || null,
      image_url: formValues.image_url || null,
      image_alt: formValues.image_alt || null,
      sort_order:
        formValues.sort_order.trim() === "" ? 0 : Number(formValues.sort_order),
      is_active: formValues.is_active,
      meta_title: brand?.meta_title ?? null,
      meta_description: brand?.meta_description ?? null,
    }

    startTransition(async () => {
      try {
        const result =
          brand && isEditing
            ? await updateBrand({ ...input, id: brand.id })
            : await createBrand(input)

        if (!result.success) {
          const message =
            result.error === "BRAND_SLUG_ALREADY_EXISTS"
              ? t("SLUG_ALREADY_EXISTS")
              : result.error
                ? translateActionError(result.error)
                : t("SAVE_ERROR")
          toast.error(message)
          return
        }

        onSaved(result.data)
        onOpenChange(false)
        toast.success(isEditing ? t("UPDATE_SUCCESS") : t("CREATE_SUCCESS"))
      } catch {
        toast.error(t("SAVE_ERROR"))
      }
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isPending) onOpenChange(nextOpen)
  }

  const imagePrefix = values.slug?.trim() || values.name?.trim() || "brand"

  const defaultTrigger = (
    <Button type="button" size="sm" className="h-8 gap-1.5 text-xs">
      <TagsIcon className="size-3.5" />
      {t("CREATE_BRAND")}
    </Button>
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger ?? defaultTrigger}</DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <TagsIcon className="size-4 text-primary" />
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
          onSubmit={(event) => {
            event.stopPropagation()
            void handleFormSubmit(handleSubmit)(event)
          }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            <FieldGroup className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="name"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="brand-name" className="text-xs">
                        {t("NAME_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="brand-name"
                        onChange={(event) =>
                          handleNameChange(event.target.value)
                        }
                        placeholder={t("NAME_PLACEHOLDER")}
                        maxLength={255}
                        disabled={isPending}
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="name_ar"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="brand-name-ar" className="text-xs">
                        {t("NAME_AR_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="brand-name-ar"
                        dir="rtl"
                        placeholder={t("NAME_AR_PLACEHOLDER")}
                        maxLength={255}
                        disabled={isPending}
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>

              <Controller
                name="slug"
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="brand-slug" className="text-xs">
                      {t("SLUG_LABEL")}
                    </FieldLabel>
                    <Input
                      {...field}
                      id="brand-slug"
                      dir="ltr"
                      onChange={(event) => {
                        editedFields.current.slug = true
                        field.onChange(event)
                      }}
                      placeholder={t("SLUG_PLACEHOLDER")}
                      maxLength={255}
                      disabled={isPending}
                      className="h-9 font-mono text-xs"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="description"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="brand-description"
                        className="text-xs"
                      >
                        {t("DESCRIPTION_LABEL")}
                      </FieldLabel>
                      <Textarea
                        {...field}
                        id="brand-description"
                        placeholder={t("DESCRIPTION_PLACEHOLDER")}
                        disabled={isPending}
                        className="min-h-18 resize-y text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="description_ar"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="brand-description-ar"
                        className="text-xs"
                      >
                        {t("DESCRIPTION_AR_LABEL")}
                      </FieldLabel>
                      <Textarea
                        {...field}
                        id="brand-description-ar"
                        dir="rtl"
                        placeholder={t("DESCRIPTION_AR_PLACEHOLDER")}
                        disabled={isPending}
                        className="min-h-18 resize-y text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="sort_order"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="brand-order" className="text-xs">
                        {t("SORT_ORDER_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="brand-order"
                        type="number"
                        step="1"
                        placeholder={t("SORT_ORDER_PLACEHOLDER")}
                        disabled={isPending}
                        className="h-9 text-xs"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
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
                        htmlFor="brand-active"
                        className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/70 px-3 text-xs sm:mt-5.5"
                      >
                        <Checkbox
                          id="brand-active"
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                          disabled={isPending}
                        />
                        {t("ACTIVE_LABEL")}
                      </FieldLabel>
                    </Field>
                  )}
                />
              </div>

              <div className="w-full space-y-6">
                <BucketImagePicker
                  bucket="public"
                  folder="brands"
                  value={values.image_url || null}
                  onChange={handleImageChange}
                  prefix={imagePrefix}
                  cropOptions={{
                    width: 256,
                    height: 256,
                    maxSize: 256,
                    quality: 0.82,
                    fileNamePrefix: imagePrefix,
                  }}
                  label={t("IMAGE_SECTION")}
                  onError={handlePickerError}
                />

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Controller
                    name="image_url"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel
                          htmlFor="brand-image-url"
                          className="text-xs"
                        >
                          {t("IMAGE_URL_LABEL")}
                        </FieldLabel>
                        <Input
                          {...field}
                          id="brand-image-url"
                          dir="ltr"
                          placeholder={t("IMAGE_URL_PLACEHOLDER")}
                          disabled={isPending}
                          className="h-9 text-xs"
                          aria-invalid={fieldState.invalid}
                        />
                        {fieldState.invalid && (
                          <FieldError errors={[fieldState.error]} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name="image_alt"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel
                          htmlFor="brand-image-alt"
                          className="text-xs"
                        >
                          {t("IMAGE_ALT_LABEL")}
                        </FieldLabel>
                        <Input
                          {...field}
                          id="brand-image-alt"
                          onChange={(event) => {
                            editedFields.current.imageAlt = true
                            field.onChange(event)
                          }}
                          placeholder={t("IMAGE_ALT_PLACEHOLDER")}
                          maxLength={255}
                          disabled={isPending}
                          className="h-9 text-xs"
                          aria-invalid={fieldState.invalid}
                        />
                        {fieldState.invalid && (
                          <FieldError errors={[fieldState.error]} />
                        )}
                      </Field>
                    )}
                  />
                </div>
              </div>
            </FieldGroup>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              className="h-9 w-full text-xs sm:w-auto"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {isPending && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              {isPending ? t("SAVING_BUTTON") : t("SAVE_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
