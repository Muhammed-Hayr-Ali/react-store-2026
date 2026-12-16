"use client"

/**
 * @file components/shared/bucket-image-picker.tsx
 * @role Pick, upload (with crop), download and delete images of a Supabase
 *       Storage bucket (e.g. `brands`, `categories`, `promo-banners`).
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  CheckCheckIcon,
  CheckIcon,
  DownloadIcon,
  ListXIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
  /** @deprecated No empty-state text is rendered any more. */
  emptyGalleryText?: string
  onError?: (errorCode: string, translatedMessage: string) => void
}

function getFileName(url: string, fallback: string): string {
  const lastSegment = url.split(/[?#]/)[0].split("/").pop()
  if (!lastSegment) return `${fallback}.webp`
  try {
    return decodeURIComponent(lastSegment)
  } catch {
    return lastSegment
  }
}

async function downloadImage(url: string, fileName: string) {
  const link = document.createElement("a")
  link.download = fileName

  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    link.href = URL.createObjectURL(await response.blob())
  } catch {
    // Fetch failed (e.g. CORS): let the browser open the file itself.
    link.href = url
    link.target = "_blank"
    link.rel = "noopener noreferrer"
  }

  document.body.appendChild(link)
  link.click()
  link.remove()

  if (link.href.startsWith("blob:")) {
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
}

/** Icon button whose name is shown in a tooltip. */
function HeaderAction({
  label,
  className = "",
  children,
  ...props
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`size-8 ${className}`}
          aria-label={label}
          {...props}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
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
  onError,
}: BucketImagePickerProps) {
  const t = useTranslations("BucketImagePicker")
  const translateActionError = useActionErrorTranslator()

  const [images, setImages] = useState<BucketStorageImage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [busy, setBusy] = useState<"upload" | "delete" | "download" | null>(
    null
  )
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [marked, setMarked] = useState<string[]>([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Kept in a ref so an inline `onError` does not trigger a refetch on every render.
  const reportRef = useRef<(code: string) => void>(() => {})
  useEffect(() => {
    reportRef.current = (code) => onError?.(code, translateActionError(code))
  })

  // Ignores late responses after `bucket` / `folder` change.
  const requestRef = useRef(0)

  const loadImages = useCallback(async () => {
    const requestId = ++requestRef.current
    setIsLoading(true)
    try {
      const result = await listBucketImages(bucket, folder)
      if (requestId !== requestRef.current) return
      if (!result.success) {
        reportRef.current(result.error)
        return
      }
      setImages(result.data)
    } finally {
      if (requestId === requestRef.current) setIsLoading(false)
    }
  }, [bucket, folder])

  useEffect(() => {
    void Promise.resolve().then(loadImages)
  }, [loadImages])

  useEffect(() => {
    if (!cropSrc) return
    return () => URL.revokeObjectURL(cropSrc)
  }, [cropSrc])

  const isLocked = isLoading || busy !== null
  const selectedImage = images.find((item) => item.url === value)
  // A value that is not part of this bucket listing still gets its own tile.
  const externalValue = value && !selectedImage ? value : null
  // While images are marked, clicking a tile marks it instead of picking it.
  const markedImages = images.filter((item) => marked.includes(item.path))
  const isMarking = markedImages.length > 0
  const allMarked = isMarking && markedImages.length === images.length
  // With nothing to show, the upload area takes the full width.
  const isEmpty = !isLoading && images.length === 0 && !externalValue
  // What the header download / delete buttons act on.
  const downloadTargets: { url: string; name?: string }[] = isMarking
    ? markedImages
    : value
      ? [{ url: value }]
      : []
  const deleteTargets = isMarking
    ? markedImages
    : selectedImage
      ? [selectedImage]
      : []

  const selectFile = (file?: File) => {
    if (!file) return

    if (!file.type.startsWith("image/")) {
      reportRef.current("INVALID_IMAGE_FILE_TYPE")
    } else if (maxBytes && file.size > maxBytes) {
      reportRef.current("IMAGE_FILE_TOO_LARGE")
    } else {
      setCropSrc(URL.createObjectURL(file))
    }
  }

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files?.[0])
    event.target.value = ""
  }

  const canDrop = !isLocked && cropSrc === null

  const handleDragOver = (event: React.DragEvent) => {
    if (!event.dataTransfer.types.includes("Files")) return
    // Always cancel, otherwise the browser opens the dropped file.
    event.preventDefault()
    event.dataTransfer.dropEffect = canDrop ? "copy" : "none"
    setIsDragging(canDrop)
  }

  const handleDragLeave = (event: React.DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event: React.DragEvent) => {
    if (!event.dataTransfer.types.includes("Files")) return
    event.preventDefault()
    setIsDragging(false)
    if (canDrop) selectFile(event.dataTransfer.files[0])
  }

  const handleUpload = async (file: File) => {
    setBusy("upload")
    try {
      const formData = new FormData()
      formData.set("bucket", bucket)
      formData.set("file", file)
      formData.set("prefix", prefix)
      if (folder) formData.set("folder", folder)
      if (maxBytes) formData.set("maxBytes", String(maxBytes))

      const result = await uploadBucketImage(formData)
      if (!result.success) {
        reportRef.current(result.error)
        return
      }

      setImages((prev) => [
        result.data,
        ...prev.filter((item) => item.path !== result.data.path),
      ])
      onChange(result.data.url)
      setCropSrc(null)
    } finally {
      setBusy(null)
    }
  }

  const handleDownload = async () => {
    setBusy("download")
    try {
      for (const { url, name } of downloadTargets) {
        await downloadImage(url, name || getFileName(url, prefix))
      }
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async () => {
    const paths = deleteTargets.map((item) => item.path)
    const removesValue = deleteTargets.some((item) => item.url === value)

    setBusy("delete")
    try {
      const result = await deleteBucketImages({ bucket, paths })
      if (!result.success) {
        reportRef.current(result.error)
        return
      }

      setImages((prev) => prev.filter((item) => !paths.includes(item.path)))
      setMarked([])
      if (removesValue) onChange(null)
    } finally {
      setBusy(null)
    }
  }

  const renderTile = (url: string, name: string, path?: string) => {
    const isActive = isMarking
      ? path !== undefined && marked.includes(path)
      : url === value

    const handleClick = () => {
      if (!isMarking) {
        onChange(isActive ? null : url)
      } else if (path !== undefined) {
        setMarked((prev) =>
          isActive ? prev.filter((item) => item !== path) : [...prev, path]
        )
      }
    }

    return (
      <div key={path ?? url} className="relative">
        <button
          type="button"
          onClick={handleClick}
          disabled={busy !== null}
          aria-pressed={isActive}
          aria-label={name}
          className={`block aspect-square w-full overflow-hidden rounded-lg border-2 bg-muted transition ${
            isActive
              ? "border-primary"
              : "border-transparent hover:border-foreground/30"
          }`}
        >
          <img
            src={url}
            alt=""
            loading="lazy"
            draggable={false}
            className="size-full object-cover"
          />
        </button>

        {isActive && (
          <span className="pointer-events-none absolute end-1.5 bottom-1.5 rounded-full bg-primary p-0.5 text-primary-foreground">
            <CheckIcon className="size-3" />
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      className="w-full min-w-0 space-y-2"
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <span className="text-xs">{label ?? t("LABEL")}</span>

        <TooltipProvider>
          <div className="flex items-center gap-1">
            {images.length > 0 && (
              <HeaderAction
                label={allMarked ? t("DESELECT_ALL") : t("SELECT_ALL")}
                onClick={() =>
                  setMarked(allMarked ? [] : images.map((item) => item.path))
                }
                disabled={isLocked}
              >
                {allMarked ? (
                  <ListXIcon className="size-4" />
                ) : (
                  <CheckCheckIcon className="size-4" />
                )}
              </HeaderAction>
            )}

            {downloadTargets.length > 0 && (
              <HeaderAction
                label={t("DOWNLOAD")}
                onClick={() => void handleDownload()}
                disabled={busy !== null}
              >
                {busy === "download" ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <DownloadIcon className="size-4" />
                )}
              </HeaderAction>
            )}

            {deleteTargets.length > 0 && (
              <HeaderAction
                label={deleteLabel ?? t("DELETE")}
                onClick={() => setConfirmOpen(true)}
                disabled={isLocked}
                className="text-destructive"
              >
                {busy === "delete" ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <Trash2Icon className="size-4" />
                )}
              </HeaderAction>
            )}

            {(isMarking ? !allMarked : Boolean(value)) && (
              <HeaderAction
                label={t("CLEAR_SELECTION")}
                onClick={() => (isMarking ? setMarked([]) : onChange(null))}
                disabled={busy !== null}
              >
                <XIcon className="size-4" />
              </HeaderAction>
            )}

            <HeaderAction
              label={t("REFRESH")}
              onClick={() => void loadImages()}
              disabled={isLocked}
            >
              <RefreshCwIcon
                className={`size-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </HeaderAction>
          </div>
        </TooltipProvider>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isLocked}
          className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground transition enabled:cursor-pointer enabled:hover:border-foreground/30 enabled:hover:text-primary disabled:opacity-50 ${
            isEmpty ? "col-span-full min-h-32" : "aspect-square"
          } ${isDragging ? "border-primary bg-primary/5 text-primary" : ""}`}
        >
          {busy === "upload" ? (
            <Loader2Icon className="size-5 animate-spin" />
          ) : (
            <PlusIcon className="size-5" />
          )}
          <span>
            {busy === "upload"
              ? t("UPLOADING")
              : (uploadLabel ?? t("UPLOAD_AND_CROP"))}
          </span>
          {isEmpty && busy !== "upload" && (
            <span className="text-[11px] opacity-80">{t("DROP_HINT")}</span>
          )}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />

        {externalValue && renderTile(externalValue, t("SELECTED_IMAGE"))}
        {images.map((item) => renderTile(item.url, item.name, item.path))}

        {isLoading &&
          images.length === 0 &&
          [0, 1, 2].map((key) => (
            <div
              key={key}
              className="aspect-square animate-pulse rounded-lg bg-muted"
            />
          ))}
      </div>

      <ImageCropDialog
        open={cropSrc !== null}
        imageSrc={cropSrc}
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
        onCancel={() => setCropSrc(null)}
        onConfirm={handleUpload}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteLabel ?? t("DELETE")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("CONFIRM_DELETE", { count: deleteTargets.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">
              {t("CROP_CANCEL")}
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                setConfirmOpen(false)
                void handleDelete()
              }}
            >
              {deleteLabel ?? t("DELETE")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
