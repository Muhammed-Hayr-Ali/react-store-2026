"use client"

import * as React from "react"
import Cropper, { type Area } from "react-easy-crop"
import { useTranslations } from "next-intl"
import { ZoomInIcon, ZoomOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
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

function AvatarCropperBody({
  imageSrc,
  isSaving,
  onCancel,
  onConfirm,
}: AvatarCropperBodyProps) {
  const t = useTranslations("AccountManager")
  const [crop, setCrop] = React.useState({ x: 0, y: 0 })
  const [zoom, setZoom] = React.useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] =
    React.useState<PixelCropArea | null>(null)

  const handleCropComplete = React.useCallback(
    (_croppedArea: Area, croppedPixels: Area) => {
      setCroppedAreaPixels(croppedPixels)
    },
    []
  )

  async function handleSave() {
    if (!croppedAreaPixels || isSaving) return
    const file = await cropAvatarToWebp(imageSrc, croppedAreaPixels, 256, 0.82)
    await onConfirm(file)
  }

  return (
    <>
      <div
        dir="ltr"
        className="relative h-64 w-full overflow-hidden rounded-xl bg-muted"
      >
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          aspect={1}
          cropShape="round"
          showGrid={false}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={handleCropComplete}
        />
      </div>

      <div className="flex items-center gap-3 px-1">
        <ZoomOutIcon className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          disabled={isSaving}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label={t("ZOOM_LABEL")}
          className="h-1.5 w-full cursor-pointer accent-primary"
        />
        <ZoomInIcon className="size-4 shrink-0 text-muted-foreground" />
      </div>

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSaving}
          onClick={onCancel}
          className="h-9 px-4 text-xs"
        >
          {t("CANCEL_BUTTON")}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isSaving || !croppedAreaPixels}
          onClick={handleSave}
          className="h-9 px-4 text-xs"
        >
          {isSaving && <Spinner className="size-3.5" />}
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">
            {t("CROP_AVATAR_TITLE")}
          </DialogTitle>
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