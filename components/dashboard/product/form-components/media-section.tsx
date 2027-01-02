"use client"

/**
 * @file components/dashboard/product/form-components/media-section.tsx
 * @description Product media section with image preview, URL input, and bucket image picker.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Controller,
  useWatch,
  type Control,
  type UseFormSetValue,
} from "react-hook-form"
import { toast } from "sonner"
import { FolderOpenIcon, ImageIcon, ImageOffIcon } from "lucide-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { BucketImagePicker } from "@/components/shared/bucket-image-picker"
import { StorageImage } from "@/components/shared/storage-image"
import { ProductFieldError } from "./shared-controls"
import type { FormInputValues, FormOutputValues } from "./types"

interface MediaSectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  isBusy: boolean
}

export function MediaSection({
  control,
  setValue,
  isBusy,
}: MediaSectionProps) {
  const t = useTranslations("ProductForm")
  const [isImagePickerOpen, setIsImagePickerOpen] = React.useState(false)
  const [failedDefaultImageUrl, setFailedDefaultImageUrl] = React.useState<
    string | null
  >(null)

  const defaultImageUrl = useWatch({ control, name: "default_image_url" }) || ""
  const hasDefaultImageError =
    Boolean(defaultImageUrl) && failedDefaultImageUrl === defaultImageUrl

  return (
    <div className="order-2 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <ImageIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("MEDIA")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("MEDIA_DESCRIPTION")}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => setIsImagePickerOpen((prev) => !prev)}
          className="h-8 cursor-pointer gap-1.5 rounded-full bg-muted/60 px-3.5 text-xs hover:bg-muted"
        >
          <FolderOpenIcon className="size-3.5" />
          {t(isImagePickerOpen ? "HIDE_MEDIA_LIBRARY" : "BROWSE_OR_UPLOAD")}
        </Button>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-4 rounded-2xl bg-muted/35 p-4 sm:flex-row">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-background text-muted-foreground">
            <AspectRatio
              ratio={1 / 1}
              className="flex w-full items-center justify-center"
            >
              {hasDefaultImageError ? (
                <ImageOffIcon className="size-6 stroke-[1.5] text-destructive" />
              ) : defaultImageUrl ? (
                <StorageImage
                  key={defaultImageUrl}
                  src={defaultImageUrl}
                  bucket="public"
                  alt={t("IMAGE_PREVIEW")}
                  nativeImg
                  className="size-full object-cover"
                  onLoad={() => setFailedDefaultImageUrl(null)}
                  onError={() => setFailedDefaultImageUrl(defaultImageUrl)}
                />
              ) : (
                <ImageIcon className="size-6 stroke-[1.5]" />
              )}
            </AspectRatio>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <Controller
              name="default_image_url"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="product-default-image"
                    className="text-xs"
                  >
                    {t("IMAGE_URL")}{" "}
                    <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="product-default-image"
                    value={field.value ?? ""}
                    onChange={(e) => {
                      setFailedDefaultImageUrl(null)
                      field.onChange(e)
                    }}
                    placeholder="https://example.com/images/product.jpg or /site-assets/products/item.png"
                    className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none"
                    dir="ltr"
                  />
                  {hasDefaultImageError && !fieldState.invalid && (
                    <p className="text-[11px] text-destructive">
                      {t("IMAGE_LOAD_ERROR")}
                    </p>
                  )}
                  {fieldState.invalid && (
                    <ProductFieldError error={fieldState.error} />
                  )}
                </Field>
              )}
            />
          </div>
        </div>

        {isImagePickerOpen && (
          <div className="rounded-2xl bg-muted/30 p-3">
            <BucketImagePicker
              bucket="public"
              folder="products"
              prefix="product"
              value={defaultImageUrl || null}
              cropOptions={{
                maxSize: 1024,
                quality: 0.85,
                fileNamePrefix: "product",
              }}
              onChange={(url) => {
                setFailedDefaultImageUrl(null)
                setValue("default_image_url", url ?? "", {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }}
              onError={(_code, translatedMessage) =>
                toast.error(translatedMessage)
              }
            />
          </div>
        )}
      </div>
    </div>
  )
}