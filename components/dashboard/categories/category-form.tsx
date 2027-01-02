"use client"

/**
 * @file components/dashboard/categories/category-form.tsx
 * @description Provides the create and edit dialog form for storefront categories.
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
import {
  Dialog,
  DialogBody,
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
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { createCategory, updateCategory } from "@/lib/actions/categories"
import type { Category } from "@/lib/actions/categories"
import {
  isValidCategoryImageUrl,
  type CategoryInput,
} from "@/lib/actions/categories/schemas"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface CategoryFormProps {
  open: boolean
  category: Category | null
  categories: Category[]
  onOpenChange: (open: boolean) => void
  onSaved: (category: Category) => void
  trigger?: React.ReactElement
}

interface CategoryFormState {
  name: string
  name_ar: string
  slug: string
  description: string
  description_ar: string
  parent_id: string
  image_url: string
  image_alt: string
  sort_order: string
  is_active: boolean
}

const emptyFormState: CategoryFormState = {
  name: "",
  name_ar: "",
  slug: "",
  description: "",
  description_ar: "",
  parent_id: "none",
  image_url: "",
  image_alt: "",
  sort_order: "0",
  is_active: true,
}

function makeFormState(category: Category | null): CategoryFormState {
  return {
    name: category?.name ?? "",
    name_ar: category?.name_ar ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    description_ar: category?.description_ar ?? "",
    parent_id: category?.parent_id ?? "none",
    image_url: category?.image_url ?? "",
    image_alt: category?.image_alt ?? "",
    sort_order: String(category?.sort_order ?? 0),
    is_active: category?.is_active ?? true,
  }
}

export function CategoryForm({
  open,
  category,
  categories,
  onOpenChange,
  onSaved,
  trigger,
}: CategoryFormProps) {
  const t = useTranslations("CategoriesManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()

  const formSchema = React.useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(1, t("CATEGORY_NAME_REQUIRED_ERROR"))
          .max(255, t("CATEGORY_NAME_TOO_LONG_ERROR")),
        name_ar: z.string().trim().max(255, t("CATEGORY_NAME_TOO_LONG_ERROR")),
        slug: z
          .string()
          .trim()
          .min(1, t("CATEGORY_SLUG_REQUIRED_ERROR"))
          .max(255, t("CATEGORY_SLUG_TOO_LONG_ERROR")),
        description: z.string(),
        description_ar: z.string(),
        parent_id: z.string(),
        image_url: z
          .string()
          .trim()
          .max(508, t("INVALID_IMAGE_URL_ERROR"))
          .refine(
            (value) => !value || isValidCategoryImageUrl(value),
            t("INVALID_IMAGE_URL_ERROR")
          ),
        image_alt: z.string().max(255, t("CATEGORY_IMAGE_ALT_TOO_LONG_ERROR")),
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

  const form = useForm<CategoryFormState>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: emptyFormState,
  })

  const { control, reset, setValue, handleSubmit: handleFormSubmit } = form
  const values = useWatch({ control })
  const editedFields = React.useRef({ slug: false, imageAlt: false })
  const isEditing = Boolean(category)

  React.useEffect(() => {
    if (!open) return
    reset(makeFormState(category))
    editedFields.current = { slug: false, imageAlt: false }
  }, [category, open, reset])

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

  const allowedParents = categories.filter((candidate) => {
    if (!category) return true
    if (candidate.id === category.id) return false

    let current = candidate
    const visited = new Set<string>()
    while (current.parent_id && !visited.has(current.id)) {
      if (current.parent_id === category.id) return false
      visited.add(current.id)
      const parent = categories.find((item) => item.id === current.parent_id)
      if (!parent) break
      current = parent
    }

    return true
  })

  const handleSubmit = (formValues: CategoryFormState) => {
    const input: CategoryInput = {
      name: formValues.name,
      name_ar: formValues.name_ar || null,
      slug: formValues.slug,
      description: formValues.description.trim() || null,
      description_ar: formValues.description_ar.trim() || null,
      parent_id: formValues.parent_id === "none" ? null : formValues.parent_id,
      image_url: formValues.image_url || null,
      image_alt: formValues.image_alt || null,
      sort_order:
        formValues.sort_order.trim() === "" ? 0 : Number(formValues.sort_order),
      is_active: formValues.is_active,
    }

    startTransition(async () => {
      try {
        const result =
          category && isEditing
            ? await updateCategory({ ...input, id: category.id })
            : await createCategory(input)

        if (!result.success) {
          const message =
            result.error === "CATEGORY_SLUG_ALREADY_EXISTS"
              ? t("SLUG_ALREADY_EXISTS")
              : result.error === "INVALID_CATEGORY_PARENT" ||
                  result.error === "PARENT_CATEGORY_NOT_FOUND"
                ? t("INVALID_PARENT")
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

  const imagePrefix = values.slug?.trim() || values.name?.trim() || "category"

  const defaultTrigger = (
    <Button type="button" size="sm" className="h-8 gap-1.5 text-xs">
      <TagsIcon className="size-3.5" />
      {t("CREATE_CATEGORY")}
    </Button>
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="w-[calc(100vw-2rem)] max-w-none gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3 sm:max-w-2xl"
      >
        <DialogHeader className="rounded-3xl bg-background px-5 py-4 pe-12 text-start">
          <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <TagsIcon className="size-4" />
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
          className="contents"
        >
          <DialogBody
            className="rounded-3xl bg-background"
            contentClassName="px-5 py-4"
          >
            <FieldGroup className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="name"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="category-name" className="text-xs">
                        {t("NAME_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="category-name"
                        onChange={(event) =>
                          handleNameChange(event.target.value)
                        }
                        placeholder={t("NAME_PLACEHOLDER")}
                        maxLength={255}
                        disabled={isPending}
                        className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                      <FieldLabel
                        htmlFor="category-name-ar"
                        className="text-xs"
                      >
                        {t("NAME_AR_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="category-name-ar"
                        dir="rtl"
                        placeholder={t("NAME_AR_PLACEHOLDER")}
                        maxLength={255}
                        disabled={isPending}
                        className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                    <FieldLabel htmlFor="category-slug" className="text-xs">
                      {t("SLUG_LABEL")}
                    </FieldLabel>
                    <Input
                      {...field}
                      id="category-slug"
                      dir="ltr"
                      onChange={(event) => {
                        editedFields.current.slug = true
                        field.onChange(event)
                      }}
                      placeholder={t("SLUG_PLACEHOLDER")}
                      maxLength={255}
                      disabled={isPending}
                      className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border font-mono"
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
                        htmlFor="category-description"
                        className="text-xs"
                      >
                        {t("DESCRIPTION_LABEL")}
                      </FieldLabel>
                      <Textarea
                        {...field}
                        id="category-description"
                        placeholder={t("DESCRIPTION_PLACEHOLDER")}
                        disabled={isPending}
                        className="min-h-18 resize-y rounded-2xl border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                        htmlFor="category-description-ar"
                        className="text-xs"
                      >
                        {t("DESCRIPTION_AR_LABEL")}
                      </FieldLabel>
                      <Textarea
                        {...field}
                        id="category-description-ar"
                        dir="rtl"
                        placeholder={t("DESCRIPTION_AR_PLACEHOLDER")}
                        disabled={isPending}
                        className="min-h-18 resize-y rounded-2xl border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                  name="parent_id"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="category-parent"
                        className="text-xs"
                      >
                        {t("PARENT_LABEL")}
                      </FieldLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) =>
                          field.onChange(value ?? "none")
                        }
                        disabled={isPending}
                      >
                        <SelectTrigger
                          id="category-parent"
                          className="h-9 w-full rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none"
                          aria-invalid={fieldState.invalid}
                        >
                          <SelectValue
                            placeholder={t("PARENT_PLACEHOLDER")}
                          />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl">
                          <SelectItem value="none" className="rounded-xl text-xs">
                            {t("NO_PARENT")}
                          </SelectItem>
                          {allowedParents.map((parent) => (
                            <SelectItem
                              key={parent.id}
                              value={parent.id}
                              className="rounded-xl text-xs"
                            >
                              {parent.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="sort_order"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="category-order"
                        className="text-xs"
                      >
                        {t("SORT_ORDER_LABEL")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="category-order"
                        type="number"
                        step="1"
                        placeholder={t("SORT_ORDER_PLACEHOLDER")}
                        disabled={isPending}
                        className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                name="is_active"
                control={control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel
                      htmlFor="category-active"
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-xs"
                    >
                      <span>{t("ACTIVE_LABEL")}</span>
                      <Switch
                        id="category-active"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isPending}
                      />
                    </FieldLabel>
                  </Field>
                )}
              />

              <div className="w-full space-y-3.5 rounded-2xl bg-muted/35 p-3.5">
                <BucketImagePicker
                  bucket="public"
                  folder="categories"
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
                          htmlFor="category-image-url"
                          className="text-xs"
                        >
                          {t("IMAGE_URL_LABEL")}
                        </FieldLabel>
                        <Input
                          {...field}
                          id="category-image-url"
                          dir="ltr"
                          placeholder={t("IMAGE_URL_PLACEHOLDER")}
                          disabled={isPending}
                          className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                          htmlFor="category-image-alt"
                          className="text-xs"
                        >
                          {t("IMAGE_ALT_LABEL")}
                        </FieldLabel>
                        <Input
                          {...field}
                          id="category-image-alt"
                          onChange={(event) => {
                            editedFields.current.imageAlt = true
                            field.onChange(event)
                          }}
                          placeholder={t("IMAGE_ALT_PLACEHOLDER")}
                          maxLength={255}
                          disabled={isPending}
                          className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
          </DialogBody>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted w-full sm:w-auto"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="h-9 w-full gap-1.5 rounded-full px-4 text-xs shadow-none sm:w-auto"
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