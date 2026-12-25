"use client"

/**
 * @file components/shared/image-crop-dialog.tsx
 * @role Reusable client-side 1:1 square image cropper modal producing an optimized WebP file.
 *       Drag (or use the arrow keys) to move the image, and the slider to zoom.
 */

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  Loader2Icon,
  RotateCcwIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  cropImageToWebp,
  type CropImageOptions,
  type PixelCropArea,
} from "@/lib/utils/image-optimizer"
import { StorageImage } from "@/components/shared/storage-image"

export interface ImageCropDialogProps {
  open: boolean
  imageSrc: string | null
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  processingLabel?: string
  cropOptions?: Omit<CropImageOptions, "width" | "height">
  onCancel: () => void
  onConfirm: (croppedFile: File) => void | Promise<void>
}

interface ImageCropDialogContentProps extends Omit<
  ImageCropDialogProps,
  "open"
> {
  imageSrc: string
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3
/** Size of the 1:1 crop frame on screen, in pixels. */
const FRAME_SIZE = 240
/** Width and height of the virtual 1:1 frame all positions are calculated in. */
const BOX_SIZE = 1000

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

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

  const [natural, setNatural] = useState({ width: 0, height: 0 })
  const [view, setView] = useState({ zoom: MIN_ZOOM, x: 0, y: 0 })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const lastPoint = useRef<{ x: number; y: number } | null>(null)

  const isReady = natural.width > 0 && natural.height > 0
  // The same numbers drive the preview and the exported 1:1 crop.
  const scale = isReady
    ? Math.max(BOX_SIZE / natural.width, BOX_SIZE / natural.height) * view.zoom
    : 0
  const width = natural.width * scale
  const height = natural.height * scale
  const left = (BOX_SIZE - width) / 2 + view.x
  const top = (BOX_SIZE - height) / 2 + view.y

  /** Moves the image without ever leaving an empty area inside the 1:1 frame. */
  const move = (dx: number, dy: number) => {
    const maxX = Math.max(0, (width - BOX_SIZE) / 2)
    const maxY = Math.max(0, (height - BOX_SIZE) / 2)
    setView((prev) => ({
      ...prev,
      x: clamp(prev.x + dx, -maxX, maxX),
      y: clamp(prev.y + dy, -maxY, maxY),
    }))
  }

  const zoomTo = (next: number) => {
    if (!isReady) return
    setView((prev) => {
      const zoom = clamp(next, MIN_ZOOM, MAX_ZOOM)
      const ratio = zoom / prev.zoom
      const nextScale = (scale / view.zoom) * zoom
      const maxX = Math.max(0, (natural.width * nextScale - BOX_SIZE) / 2)
      const maxY = Math.max(0, (natural.height * nextScale - BOX_SIZE) / 2)
      return {
        zoom,
        x: clamp(prev.x * ratio, -maxX, maxX),
        y: clamp(prev.y * ratio, -maxY, maxY),
      }
    })
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!lastPoint.current || isSubmitting) return
    const unit = BOX_SIZE / event.currentTarget.clientWidth
    move(
      (event.clientX - lastPoint.current.x) * unit,
      (event.clientY - lastPoint.current.y) * unit
    )
    lastPoint.current = { x: event.clientX, y: event.clientY }
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step = BOX_SIZE / 50
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const delta = moves[event.key]
    if (!delta || isSubmitting) return
    event.preventDefault()
    move(...delta)
  }

  const handleConfirm = async () => {
    if (!isReady || isSubmitting) return

    const side = BOX_SIZE / scale
    const crop: PixelCropArea = {
      x: Math.max(0, -left / scale),
      y: Math.max(0, -top / scale),
      width: side,
      height: side,
    }

    setIsSubmitting(true)
    try {
      const file = await cropImageToWebp(imageSrc, crop, {
        maxSize: 256,
        quality: 0.82,
        ...cropOptions,
        width: cropOptions?.maxSize ?? 256,
        height: cropOptions?.maxSize ?? 256,
      })
      await onConfirm(file)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(nextOpen: boolean) => {
        if (!nextOpen && !isSubmitting) onCancel()
      }}
    >
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm flex-col gap-0 overflow-hidden p-0 sm:max-w-sm"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 pe-12 text-start">
          <DialogTitle className="text-sm font-semibold">
            {resolvedTitle}
          </DialogTitle>
          <DialogDescription className="text-xs">{t("HINT")}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 space-y-4 overflow-y-auto p-5">
          <div
            dir="ltr"
            tabIndex={0}
            role="group"
            aria-label={t("HINT")}
            onKeyDown={handleKeyDown}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId)
              lastPoint.current = { x: event.clientX, y: event.clientY }
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={() => (lastPoint.current = null)}
            onPointerCancel={() => (lastPoint.current = null)}
            style={{
              aspectRatio: "1 / 1",
              maxWidth: FRAME_SIZE,
            }}
            className="relative mx-auto aspect-square w-full cursor-grab touch-none overflow-hidden rounded-xl bg-muted ring-1 ring-border outline-none select-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
          >
            <StorageImage
              src={imageSrc}
              alt=""
              nativeImg
              draggable={false}
              onLoad={(event) =>
                setNatural({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }
              style={{
                width: `${(width / BOX_SIZE) * 100}%`,
                height: `${(height / BOX_SIZE) * 100}%`,
                left: `${(left / BOX_SIZE) * 100}%`,
                top: `${(top / BOX_SIZE) * 100}%`,
              }}
              className="pointer-events-none absolute max-w-none"
            />

            {isReady ? (
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }, (_, index) => (
                  <span key={index} className="border border-white/30" />
                ))}
              </div>
            ) : (
              <Loader2Icon className="absolute inset-0 m-auto size-6 animate-spin text-muted-foreground" />
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              onClick={() => zoomTo(view.zoom - 0.2)}
              disabled={isSubmitting || view.zoom <= MIN_ZOOM}
              aria-label={t("ZOOM_OUT")}
            >
              <ZoomOutIcon className="size-4" />
            </Button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={view.zoom}
              onChange={(event) => zoomTo(Number(event.target.value))}
              disabled={isSubmitting}
              aria-label={t("ZOOM", { value: view.zoom.toFixed(1) })}
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-primary"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              onClick={() => zoomTo(view.zoom + 0.2)}
              disabled={isSubmitting || view.zoom >= MAX_ZOOM}
              aria-label={t("ZOOM_IN")}
            >
              <ZoomInIcon className="size-4" />
            </Button>
          </div>
        </div>

        <DialogFooter className="m-0 shrink-0 flex-row items-center justify-end gap-2 border-t border-border/60 px-5 py-3.5 sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="me-auto gap-1.5"
            onClick={() => setView({ zoom: MIN_ZOOM, x: 0, y: 0 })}
            disabled={isSubmitting}
          >
            <RotateCcwIcon className="size-3.5" />
            {t("RESET")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {cancelLabel ?? t("CANCEL")}
          </Button>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => void handleConfirm()}
            disabled={!isReady || isSubmitting}
          >
            {isSubmitting && <Loader2Icon className="size-3.5 animate-spin" />}
            {isSubmitting
              ? (processingLabel ?? t("PROCESSING"))
              : (confirmLabel ?? t("CONFIRM"))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ImageCropDialog({
  open,
  imageSrc,
  ...props
}: ImageCropDialogProps) {
  if (!open || !imageSrc) return null

  return (
    <ImageCropDialogContent key={imageSrc} imageSrc={imageSrc} {...props} />
  )
}
