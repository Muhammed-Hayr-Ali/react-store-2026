"use client"

/**
 * @file components/shared/bucket-image-picker.tsx
 * @role Reusable UI component to crop/upload a new image, pick an existing image,
 *       or delete image(s) from a Supabase Storage bucket (e.g., `brands`, `categories`).
 */

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import {
  deleteBucketImages,
  listBucketImages,
  uploadBucketImage,
  type BucketStorageImage,
} from "@/lib/actions/storage"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import type { CropImageOptions } from "@/lib/utils/image-optimizer"
import { ImageCropDialog } from "@/components/shared/image-crop-dialog"

export interface BucketImagePickerProps {
  bucket: string
  value?: string | null
  onChange: (imageUrl: string | null) => void
  prefix?: string
  folder?: string
  maxBytes?: number
  cropOptions?: CropImageOptions
  label?: string
  uploadLabel?: string
  deleteLabel?: string
  emptyGalleryText?: string
  onError?: (errorCode: string, translatedMessage: string) => void
}

export function BucketImagePicker({
  bucket,
  value = null,
  onChange,
  prefix = "image",
  folder = "",
  maxBytes,
  cropOptions,
  label,
  uploadLabel,
  deleteLabel,
  emptyGalleryText,
  onError,
}: BucketImagePickerProps) {
  const t = useTranslations("BucketImagePicker")
  const translateActionError = useActionErrorTranslator()

  const resolvedLabel = label ?? t("LABEL")
  const resolvedUploadLabel = uploadLabel ?? t("UPLOAD_AND_CROP")
  const resolvedDeleteLabel = deleteLabel ?? t("DELETE")
  const resolvedEmptyGalleryText = emptyGalleryText ?? t("EMPTY_GALLERY")

  const [images, setImages] = useState<BucketStorageImage[]>([])
  const [isLoadingList, setIsLoadingList] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [deletingPaths, setDeletingPaths] = useState<string[]>([])
  const [pendingSrc, setPendingSrc] = useState<string | null>(null)
  const [cropOpen, setCropOpen] = useState(false)

  const reportError = useCallback(
    (code: string) => {
      onError?.(code, translateActionError(code))
    },
    [onError, translateActionError]
  )

  const refreshImages = useCallback(async () => {
    setIsLoadingList(true)
    try {
      const result = await listBucketImages(bucket, folder)
      if (!result.success) {
        reportError(result.error)
        return
      }
      setImages(result.data)
    } finally {
      setIsLoadingList(false)
    }
  }, [bucket, folder, reportError])

  useEffect(() => {
    let active = true

    Promise.resolve().then(async () => {
      if (!active) return
      setIsLoadingList(true)
      try {
        const result = await listBucketImages(bucket, folder)
        if (!active) return
        if (!result.success) {
          reportError(result.error)
          return
        }
        setImages(result.data)
      } finally {
        if (active) {
          setIsLoadingList(false)
        }
      }
    })

    return () => {
      active = false
    }
  }, [bucket, folder, reportError])

  useEffect(() => {
    return () => {
      if (pendingSrc?.startsWith("blob:")) {
        URL.revokeObjectURL(pendingSrc)
      }
    }
  }, [pendingSrc])

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      reportError("INVALID_IMAGE_FILE_TYPE")
      return
    }

    if (maxBytes && file.size > maxBytes) {
      reportError("IMAGE_FILE_TOO_LARGE")
      return
    }

    if (pendingSrc?.startsWith("blob:")) {
      URL.revokeObjectURL(pendingSrc)
    }

    const objectUrl = URL.createObjectURL(file)
    setPendingSrc(objectUrl)
    setCropOpen(true)
  }

  const handleCancelCrop = () => {
    setCropOpen(false)
    if (pendingSrc?.startsWith("blob:")) {
      URL.revokeObjectURL(pendingSrc)
    }
    setPendingSrc(null)
  }

  const handleConfirmCrop = async (croppedFile: File) => {
    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.set("bucket", bucket)
      formData.set("file", croppedFile)
      formData.set("prefix", prefix)
      if (folder) formData.set("folder", folder)
      if (maxBytes) formData.set("maxBytes", String(maxBytes))

      const uploaded = await uploadBucketImage(formData)
      if (!uploaded.success) {
        reportError(uploaded.error)
        return
      }

      onChange(uploaded.data.url)
      setImages((prev) => [
        uploaded.data,
        ...prev.filter((item) => item.path !== uploaded.data.path),
      ])
      handleCancelCrop()
    } finally {
      setIsUploading(false)
    }
  }

  const handleDeleteImage = async (target: BucketStorageImage) => {
    if (deletingPaths.includes(target.path)) return

    setDeletingPaths((prev) => [...prev, target.path])
    try {
      const result = await deleteBucketImages({
        bucket,
        paths: [target.path],
      })

      if (!result.success) {
        reportError(result.error)
        return
      }

      setImages((prev) => prev.filter((item) => item.path !== target.path))
      if (value === target.url) {
        onChange(null)
      }
    } finally {
      setDeletingPaths((prev) => prev.filter((p) => p !== target.path))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium">{resolvedLabel}</span>

        <div className="flex items-center gap-2">
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded-lg border px-3 py-1.5 text-xs hover:bg-muted"
            >
              {t("CLEAR_SELECTION")}
            </button>
          )}

          <label className="cursor-pointer rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90">
            {isUploading ? t("UPLOADING") : resolvedUploadLabel}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileInputChange}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {value && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
          <img
            src={value}
            alt={resolvedLabel}
            className="h-14 w-14 rounded-md border object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">{t("SELECTED_IMAGE")}</p>
            <p className="truncate text-xs text-muted-foreground" dir="ltr">
              {value}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t("BUCKET_IMAGES", { bucket })}
          </span>
          <button
            type="button"
            onClick={() => void refreshImages()}
            disabled={isLoadingList}
            className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            {isLoadingList ? t("REFRESHING") : t("REFRESH")}
          </button>
        </div>

        {isLoadingList && images.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {t("LOADING_IMAGES")}
          </p>
        ) : images.length === 0 ? (
          <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
            {resolvedEmptyGalleryText}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {images.map((item) => {
              const isSelected = value === item.url
              const isDeleting = deletingPaths.includes(item.path)

              return (
                <div
                  key={item.path}
                  className={`group relative overflow-hidden rounded-lg border p-1 transition ${
                    isSelected
                      ? "border-primary ring-2 ring-primary/30"
                      : "hover:border-foreground/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChange(isSelected ? null : item.url)}
                    className="block aspect-square w-full overflow-hidden rounded-md bg-muted"
                  >
                    <img
                      src={item.url}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteImage(item)}
                    disabled={isDeleting}
                    aria-label={`${resolvedDeleteLabel} ${item.name}`}
                    className="hover:text-destructive-foreground mt-1 w-full rounded bg-destructive/10 py-1 text-[11px] font-medium text-destructive hover:bg-destructive disabled:opacity-50"
                  >
                    {isDeleting ? t("DELETING") : resolvedDeleteLabel}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ImageCropDialog
        open={cropOpen}
        imageSrc={pendingSrc}
        title={t("CROP_DIALOG_TITLE")}
        confirmLabel={t("CROP_CONFIRM")}
        cancelLabel={t("CROP_CANCEL")}
        processingLabel={t("CROP_PROCESSING")}
        cropOptions={{
          maxSize: 256,
          quality: 0.82,
          fileNamePrefix: prefix,
          ...cropOptions,
        }}
        onCancel={handleCancelCrop}
        onConfirm={handleConfirmCrop}
      />
    </div>
  )
}
