"use client"

/**
 * @file components/shared/image-crop-dialog.tsx
 * @role Reusable client-side image cropper modal producing an optimized WebP file.
 */

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  cropImageToWebp,
  type CropImageOptions,
  type PixelCropArea,
} from "@/lib/utils/image-optimizer"

export interface ImageCropDialogProps {
  open: boolean
  imageSrc: string | null
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  processingLabel?: string
  cropOptions?: CropImageOptions
  onCancel: () => void
  onConfirm: (croppedFile: File) => void | Promise<void>
}

interface ImageCropDialogContentProps
  extends Omit<ImageCropDialogProps, "open"> {
  imageSrc: string
}

function ImageCropDialogContent({
  imageSrc,
  title,
  confirmLabel,
  cancelLabel,
  processingLabel,
  cropOptions,
  onCancel,
  onConfirm,
}: ImageCropDialogContentProps) {
  const t = useTranslations("ImageCropDialog")

  const resolvedTitle = title ?? t("TITLE")
  const resolvedConfirmLabel = confirmLabel ?? t("CONFIRM")
  const resolvedCancelLabel = cancelLabel ?? t("CANCEL")
  const resolvedProcessingLabel = processingLabel ?? t("PROCESSING")

  const imageRef = useRef<HTMLImageElement | null>(null)
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const aspectRatio =
    cropOptions?.width && cropOptions?.height
      ? cropOptions.width / cropOptions.height
      : 1

  const boxWidth = 280
  const boxHeight = Math.max(
    140,
    Math.min(320, Math.round(boxWidth / aspectRatio))
  )

  const handleConfirm = async () => {
    if (naturalSize.width <= 0 || naturalSize.height <= 0 || isSubmitting) {
      return
    }

    try {
      setIsSubmitting(true)

      const baseScale = Math.max(
        boxWidth / naturalSize.width,
        boxHeight / naturalSize.height
      )
      const effectiveScale = baseScale * zoom

      const renderedWidth = naturalSize.width * effectiveScale
      const renderedHeight = naturalSize.height * effectiveScale

      const imageLeft = (boxWidth - renderedWidth) / 2 + offsetX
      const imageTop = (boxHeight - renderedHeight) / 2 + offsetY

      const rawX = (0 - imageLeft) / effectiveScale
      const rawY = (0 - imageTop) / effectiveScale
      const rawWidth = boxWidth / effectiveScale
      const rawHeight = boxHeight / effectiveScale

      const crop: PixelCropArea = {
        x: Math.max(0, Math.min(naturalSize.width - 1, rawX)),
        y: Math.max(0, Math.min(naturalSize.height - 1, rawY)),
        width: Math.max(1, Math.min(naturalSize.width, rawWidth)),
        height: Math.max(1, Math.min(naturalSize.height, rawHeight)),
      }

      const file = await cropImageToWebp(imageSrc, crop, {
        maxSize: 256,
        quality: 0.82,
        ...cropOptions,
      })

      await onConfirm(file)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={resolvedTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-md space-y-4 rounded-xl border bg-background p-5 shadow-lg">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">{resolvedTitle}</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label={resolvedCancelLabel}
            className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="flex justify-center">
          <div
            style={{ width: `${boxWidth}px`, height: `${boxHeight}px` }}
            className="relative overflow-hidden rounded-lg border bg-muted"
          >
            <img
              ref={imageRef}
              src={imageSrc}
              alt={resolvedTitle}
              onLoad={(e) => {
                setNaturalSize({
                  width: e.currentTarget.naturalWidth,
                  height: e.currentTarget.naturalHeight,
                })
              }}
              style={{
                transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className="h-full w-full object-contain select-none transition-transform duration-75"
            />
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">
              {t("ZOOM", { value: zoom.toFixed(1) })}
            </span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">
                {t("OFFSET_X", { value: offsetX })}
              </span>
              <input
                type="range"
                min={-120}
                max={120}
                step={2}
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="w-full"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">
                {t("OFFSET_Y", { value: offsetY })}
              </span>
              <input
                type="range"
                min={-120}
                max={120}
                step={2}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="w-full"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50"
          >
            {resolvedCancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting ? resolvedProcessingLabel : resolvedConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ImageCropDialog({
  open,
  imageSrc,
  ...props
}: ImageCropDialogProps) {
  if (!open || !imageSrc) return null

  return <ImageCropDialogContent key={imageSrc} imageSrc={imageSrc} {...props} />
}