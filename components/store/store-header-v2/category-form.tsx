"use client"

/**
 * @file components/dashboard/categories/category-form.tsx
 * @description Create and edit dialog form for storefront categories.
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
    const generated = slugify(name, { lower: true, strict: true })
    setValue("name", name, { shouldValidate: true, shouldDirty: true })
    if (!editedFields.current.slug) {
      setValue("slug", generated, { shouldValidate: true, shouldDirty: true })
    }
    if (!editedFields.current.imageAlt) {
      setValue("image_alt", generated, { shouldValidate: true, shouldDirty: true })
    }
  }

  const allowedParents = React.useMemo(() => {
    if (!category) return categories
    return categories.filter((candidate) => {
      if (candidate.id === category.id) return false
      let current: Category | undefined = candidate
      const visited = new Set<string>()
      while (current?.parent_id && !visited.has(current.id)) {
        if (current.parent_id === category.id) return false
        visited.add(current.id)
        current = categories.find((item) => item.id === current?.parent_id)
      }
      return true
    })
  }, [categories, category])

  const onSubmit = (formValues: CategoryFormState) => {
    const payload: CategoryInput = {
      name: formValues.name,
      name_ar: formValues.name_ar || null,
      slug: formValues.slug,
      description: null,
      description_ar: null,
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
            ? await updateCategory({ ...payload, id: category.id })
            : await createCategory(payload)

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

  const imagePrefix = values.slug?.trim() || values.name?.trim() || "category"

  const defaultTrigger = (
    <Button type="button" size="sm" className="h-8 gap-1.5 text-xs">
      <TagsIcon className="size-3.5" />
      {t("CREATE_CATEGORY")}
    </Button>
  )

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogTrigger asChild>{trigger ?? defaultTrigger}</DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => isPending && e.preventDefault()}
        onEscapeKeyDown={(e) => isPending && e.preventDefault()}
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
            {isEditing ? t("FORM_EDIT_DESCRIPTION") : t("FORM_CREATE_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleFormSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            <FieldGroup className="space-y-4">
              <BucketImagePicker
                bucket="public"
                folder="categories"
                value={values.image_url || null}
                onChange={(url) =>
                  setValue("image_url", url ?? "", {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
                prefix={imagePrefix}
                cropOptions={{
                  width: 256,
                  height: 256,
                  maxSize: 256,
                  quality: 0.82,
                  fileNamePrefix: imagePrefix,
                }}
                label={t("IMAGE_SECTION")}
                onError={(_code, msg) => toast.error(msg)}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Controller
                  control={control}
                  name="name"
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel htmlFor="cat-name">{t("NAME_LABEL")}</FieldLabel>
                      <Input
                        id="cat-name"
                        value={field.value}
                        onChange={(e) => handleNameChange(e.target.value)}
                      />
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />

                <Controller
                  control={control}
                  name="slug"
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel htmlFor="cat-slug">{t("SLUG_LABEL")}</FieldLabel>
                      <Input
                        id="cat-slug"
                        {...field}
                        onChange={(e) => {
                          editedFields.current.slug = true
                          field.onChange(e)
                        }}
                      />
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Controller
                  control={control}
                  name="parent_id"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>{t("PARENT_LABEL")}</FieldLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t("NO_PARENT")}</SelectItem>
                          {allowedParents.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.name_ar || item.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                />

                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <Field className="justify-end">
                      <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/60 px-3 text-xs font-medium">
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                        />
                        <span>{t("IS_ACTIVE_LABEL")}</span>
                      </label>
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
              onClick={() => onOpenChange(false)}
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
              {isPending && <LoaderCircleIcon className="size-3.5 animate-spin" />}
              {isEditing ? t("SAVE_BUTTON") : t("CREATE_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}