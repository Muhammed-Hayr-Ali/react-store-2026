"use client"

import * as React from "react"
import Cropper, { type Area } from "react-easy-crop"
import { useTranslations } from "next-intl"
import { RotateCcwIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import {
  cropAvatarToWebp,
  type PixelCropArea,
} from "@/lib/utils/image-optimizer"

interface AvatarCropDialogProps {
  imageSrc: string | null
  open: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (croppedFile: File) => Promise<void>
}

interface AvatarCropperBodyProps {
  imageSrc: string
  isSaving: boolean
  onCancel: () => void
  onConfirm: (croppedFile: File) => Promise<void>
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3

const clampZoom = (value: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))

function AvatarCropperBody({
  imageSrc,
  isSaving,
  onCancel,
  onConfirm,
}: AvatarCropperBodyProps) {
  const t = useTranslations("AccountManager")
  const [crop, setCrop] = React.useState({ x: 0, y: 0 })
  const [zoom, setZoom] = React.useState(MIN_ZOOM)
  const [croppedAreaPixels, setCroppedAreaPixels] =
    React.useState<PixelCropArea | null>(null)
  // Covers the cropping step, before the parent sets `isSaving`.
  const [isProcessing, setIsProcessing] = React.useState(false)
  const isBusy = isSaving || isProcessing

  const handleCropComplete = React.useCallback(
    (_croppedArea: Area, croppedPixels: Area) => {
      setCroppedAreaPixels(croppedPixels)
    },
    []
  )

  async function handleSave() {
    if (!croppedAreaPixels || isBusy) return
    setIsProcessing(true)
    try {
      const file = await cropAvatarToWebp(
        imageSrc,
        croppedAreaPixels,
        256,
        0.82
      )
      await onConfirm(file)
    } finally {
      setIsProcessing(false)
    }
  }

  function handleReset() {
    setCrop({ x: 0, y: 0 })
    setZoom(MIN_ZOOM)
  }

  return (
    <>
      <div className="min-h-0 space-y-4 overflow-y-auto p-5">
        <div
          dir="ltr"
          className="relative mx-auto aspect-square w-full max-w-60 overflow-hidden rounded-xl bg-muted ring-1 ring-border"
        >
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            aspect={1}
            cropShape="round"
            objectFit="cover"
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            onClick={() => setZoom(clampZoom(zoom - 0.2))}
            disabled={isBusy || zoom <= MIN_ZOOM}
            aria-label={t("ZOOM_OUT")}
          >
            <ZoomOutIcon className="size-4" />
          </Button>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={isBusy}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label={t("ZOOM_LABEL")}
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-primary"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            onClick={() => setZoom(clampZoom(zoom + 0.2))}
            disabled={isBusy || zoom >= MAX_ZOOM}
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
          className="me-auto gap-1.5 text-xs"
          onClick={handleReset}
          disabled={isBusy}
        >
          <RotateCcwIcon className="size-3.5" />
          {t("RESET_BUTTON")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-xs"
          disabled={isBusy}
          onClick={onCancel}
        >
          {t("CANCEL_BUTTON")}
        </Button>
        <Button
          type="button"
          size="sm"
          className="gap-1.5 text-xs"
          disabled={isBusy || !croppedAreaPixels}
          onClick={() => void handleSave()}
        >
          {isBusy && <Spinner className="size-3.5" />}
          <span>{t("SAVE_AVATAR_BUTTON")}</span>
        </Button>
      </DialogFooter>
    </>
  )
}

export function AvatarCropDialog({
  imageSrc,
  open,
  isSaving,
  onOpenChange,
  onConfirm,
}: AvatarCropDialogProps) {
  const t = useTranslations("AccountManager")

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSaving) onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm flex-col gap-0 overflow-hidden p-0 sm:max-w-sm"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 pe-12 text-start">
          <DialogTitle className="text-sm font-semibold">
            {t("CROP_AVATAR_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("CROP_AVATAR_HINT")}
          </DialogDescription>
        </DialogHeader>

        {imageSrc && (
          <AvatarCropperBody
            key={imageSrc}
            imageSrc={imageSrc}
            isSaving={isSaving}
            onCancel={() => onOpenChange(false)}
            onConfirm={onConfirm}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
