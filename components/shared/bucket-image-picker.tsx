"use client"

/**
 * @file components/shared/bucket-image-picker.tsx
 * @role Simple folder browser + image picker for a Supabase Storage bucket
 *       (e.g. `public`), supporting folder navigation, folder creation,
 *       upload (with crop), drag-and-drop, multi-select, download, and delete.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  CheckCheckIcon,
  CheckIcon,
  ChevronRightIcon,
  DownloadIcon,
  FolderIcon,
  FolderPlusIcon,
  HomeIcon,
  ListXIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { deleteBucketImages, uploadBucketImage } from "@/lib/actions/storage"
import {
  manageStorageFolder,
  type FolderEntry,
} from "@/lib/actions/storage/folder-actions"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import type { CropImageOptions } from "@/lib/utils/image-optimizer"

import { ImageCropDialog } from "@/components/shared/image-crop-dialog"
import { StorageImage } from "@/components/shared/storage-image"

export interface BucketImagePickerProps {
  bucket?: string
  /** Relative storage path inside the bucket, starting with `/` (e.g. "/categories/grains.webp"). */
  value?: string | null
  onChange: (imagePath: string | null) => void
  prefix?: string
  /** Initial folder path inside the bucket (e.g. "brands", "categories", ""). */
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

function normalizePath(raw?: string | null): string {
  if (!raw) return ""
  return raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")
}

function toLeadingSlashPath(raw?: string | null): string | null {
  const normalized = normalizePath(raw)
  return normalized ? `/${normalized}` : null
}

function isExternalUrl(raw?: string | null): boolean {
  if (!raw) return false
  return /^(https?:\/\/|data:|blob:)/i.test(raw.trim())
}

function getFileName(pathOrUrl: string, fallback: string): string {
  const lastSegment = pathOrUrl.split(/[?#]/)[0].split("/").pop()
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
          className={`size-8 rounded-full bg-background hover:bg-background/70 ${className}`}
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
  bucket = "public",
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

  const [prevFolder, setPrevFolder] = useState(folder)
  const [currentFolder, setCurrentFolder] = useState(() =>
    normalizePath(folder)
  )
  const [folders, setFolders] = useState<FolderEntry[]>([])
  const [images, setImages] = useState<FolderEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [busy, setBusy] = useState<
    "upload" | "delete" | "download" | "createFolder" | null
  >(null)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [marked, setMarked] = useState<string[]>([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  // Sync when the initial `folder` prop changes from the parent (without useEffect)
  if (prevFolder !== folder) {
    setPrevFolder(folder)
    setCurrentFolder(normalizePath(folder))
    setMarked([])
    setCreatingFolder(false)
    setNewFolderName("")
  }

  const reportRef = useRef<(code: string) => void>(() => {})
  useEffect(() => {
    reportRef.current = (code) => onError?.(code, translateActionError(code))
  })

  const requestRef = useRef(0)

  const loadEntries = useCallback(async () => {
    const requestId = ++requestRef.current
    setIsLoading(true)
    try {
      const result = await manageStorageFolder({
        action: "list",
        bucket,
        folder: currentFolder,
      })
      if (requestId !== requestRef.current) return
      if (!result.success) {
        reportRef.current(result.error)
        return
      }
      if (result.data.action !== "list") return

      const nextFolders: FolderEntry[] = []
      const nextImages: FolderEntry[] = []

      for (const item of result.data.items) {
        if (item.kind === "folder") {
          nextFolders.push(item)
        } else if (item.path) {
          nextImages.push(item)
        }
      }

      setFolders(nextFolders)
      setImages(nextImages)
    } finally {
      if (requestId === requestRef.current) setIsLoading(false)
    }
  }, [bucket, currentFolder])

  useEffect(() => {
    void Promise.resolve().then(loadEntries)
  }, [loadEntries])

  useEffect(() => {
    if (!cropSrc) return
    return () => URL.revokeObjectURL(cropSrc)
  }, [cropSrc])

  const normalizedValue = value ? normalizePath(value) : null
  const isLocked = isLoading || busy !== null
  const selectedImage = images.find(
    (item) => normalizePath(item.path) === normalizedValue
  )
  const externalValue =
    value && !selectedImage && isExternalUrl(value) ? value.trim() : null
  const markedImages = images.filter((item) =>
    marked.includes(normalizePath(item.path))
  )
  const isMarking = markedImages.length > 0
  const allMarked = isMarking && markedImages.length === images.length
  const isEmpty =
    !isLoading && folders.length === 0 && images.length === 0 && !externalValue

  const downloadTargets: { url: string; name?: string }[] = isMarking
    ? markedImages
        .map((item) => ({
          url: item.publicUrl ?? "",
          name: item.name,
        }))
        .filter((entry) => Boolean(entry.url))
    : selectedImage?.publicUrl
      ? [{ url: selectedImage.publicUrl, name: selectedImage.name }]
      : externalValue && /^https?:\/\//i.test(externalValue)
        ? [{ url: externalValue }]
        : []

  const deleteTargets = isMarking
    ? markedImages
    : selectedImage
      ? [selectedImage]
      : []

  const breadcrumbs = currentFolder ? currentFolder.split("/") : []

  const navigateTo = (nextFolder: string) => {
    if (nextFolder === currentFolder) return
    setMarked([])
    setCreatingFolder(false)
    setNewFolderName("")
    setCurrentFolder(nextFolder)
  }

  const selectFile = (file?: File) => {
    if (!file) return

    const isSvg =
      file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")

    if (!file.type.startsWith("image/") && !isSvg) {
      reportRef.current("INVALID_IMAGE_FILE_TYPE")
    } else if (maxBytes && file.size > maxBytes) {
      reportRef.current("IMAGE_FILE_TOO_LARGE")
    } else if (isSvg) {
      void handleUpload(file)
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
      if (currentFolder) formData.set("folder", currentFolder)
      if (maxBytes) formData.set("maxBytes", String(maxBytes))

      const result = await uploadBucketImage(formData)
      if (!result.success) {
        reportRef.current(result.error)
        return
      }

      const storagePath = normalizePath(result.data.path)
      const relativePath = toLeadingSlashPath(storagePath)
      const uploadedEntry: FolderEntry = {
        name: result.data.name,
        path: storagePath,
        kind: "file",
        size: 0,
        mimeType: file.type || "image/webp",
        updatedAt: new Date().toISOString(),
        publicUrl: result.data.url,
      }

      setImages((prev) => [
        uploadedEntry,
        ...prev.filter(
          (item) => normalizePath(item.path) !== uploadedEntry.path
        ),
      ])
      onChange(relativePath)
      setCropSrc(null)
    } finally {
      setBusy(null)
    }
  }

  const handleCreateFolder = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const cleanName = newFolderName.trim()
    if (!cleanName) return

    setBusy("createFolder")
    try {
      const result = await manageStorageFolder({
        action: "create",
        bucket,
        folder: currentFolder,
        newName: cleanName,
      })
      if (!result.success) {
        reportRef.current(result.error)
        return
      }

      setNewFolderName("")
      setCreatingFolder(false)
      await loadEntries()
    } finally {
      setBusy(null)
    }
  }

  const handleDownload = async () => {
    setBusy("download")
    try {
      for (const { url, name } of downloadTargets) {
        if (url) await downloadImage(url, name || getFileName(url, prefix))
      }
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async () => {
    const paths = deleteTargets.map((item) => item.path)
    const removesValue = deleteTargets.some(
      (item) => normalizePath(item.path) === normalizedValue
    )

    setBusy("delete")
    try {
      const result = await deleteBucketImages({ bucket, paths })
      if (!result.success) {
        reportRef.current(result.error)
        return
      }

      const deletedSet = new Set(paths.map((p) => normalizePath(p)))
      setImages((prev) =>
        prev.filter((item) => !deletedSet.has(normalizePath(item.path)))
      )
      setMarked([])
      if (removesValue) onChange(null)
    } finally {
      setBusy(null)
    }
  }

  const renderTile = (
    rawPath: string,
    name: string,
    options?: { isExternal?: boolean }
  ) => {
    const isExternal = Boolean(options?.isExternal)
    const normalizedItemPath = isExternal
      ? rawPath.trim()
      : normalizePath(rawPath)
    const relativePath = isExternal
      ? normalizedItemPath
      : (toLeadingSlashPath(normalizedItemPath) ?? rawPath)

    const isActive = isExternal
      ? !isMarking && value?.trim() === normalizedItemPath
      : isMarking
        ? marked.includes(normalizedItemPath)
        : normalizedItemPath === normalizedValue

    const handleClick = () => {
      if (isExternal) {
        onChange(isActive ? null : rawPath)
        return
      }
      if (!isMarking) {
        onChange(isActive ? null : relativePath)
      } else {
        setMarked((prev) =>
          isActive
            ? prev.filter((item) => item !== normalizedItemPath)
            : [...prev, normalizedItemPath]
        )
      }
    }

    return (
      <div key={normalizedItemPath} className="relative">
        <button
          type="button"
          onClick={handleClick}
          disabled={busy !== null}
          aria-pressed={isActive}
          aria-label={name}
          className={`block aspect-square w-full overflow-hidden rounded-2xl border-2 bg-background transition ${
            isActive
              ? "border-primary"
              : "border-transparent hover:border-foreground/30"
          }`}
        >
          <StorageImage
            src={relativePath}
            bucket={isExternal ? undefined : bucket}
            alt=""
            nativeImg
            loading="lazy"
            draggable={false}
            className="size-full object-cover"
          />
        </button>

        {isActive && (
          <span className="pointer-events-none absolute inset-e-1.5 bottom-1.5 rounded-full bg-primary p-0.5 text-primary-foreground">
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
      {/* Header & Actions */}
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium">{label ?? t("LABEL")}</span>

        <TooltipProvider>
          <div className="flex items-center gap-1">
            <HeaderAction
              label="مجلد جديد"
              onClick={() => setCreatingFolder((prev) => !prev)}
              disabled={isLocked}
            >
              <FolderPlusIcon className="size-4" />
            </HeaderAction>

            {images.length > 0 && (
              <HeaderAction
                label={allMarked ? t("DESELECT_ALL") : t("SELECT_ALL")}
                onClick={() =>
                  setMarked(
                    allMarked
                      ? []
                      : images.map((item) => normalizePath(item.path))
                  )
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
              onClick={() => void loadEntries()}
              disabled={isLocked}
            >
              <RefreshCwIcon
                className={`size-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </HeaderAction>
          </div>
        </TooltipProvider>
      </div>

      {/* Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-background px-2.5 py-1.5 text-xs">
        <button
          type="button"
          onClick={() => navigateTo("")}
          disabled={isLocked || currentFolder === ""}
          className={`flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
            currentFolder === ""
              ? "font-medium text-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <HomeIcon className="size-3.5" />
          <span>{bucket}</span>
        </button>

        {breadcrumbs.map((segment, index) => {
          const targetPath = breadcrumbs.slice(0, index + 1).join("/")
          const isLast = index === breadcrumbs.length - 1
          return (
            <div key={targetPath} className="flex items-center gap-1">
              <ChevronRightIcon className="size-3 text-muted-foreground rtl:rotate-180" />
              <button
                type="button"
                onClick={() => navigateTo(targetPath)}
                disabled={isLocked || isLast}
                className={`rounded-full px-2 py-0.5 transition ${
                  isLast
                    ? "font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {segment}
              </button>
            </div>
          )
        })}
      </div>

      {/* Inline Create Folder Bar */}
      {creatingFolder && (
        <form
          onSubmit={(e) => {
            e.stopPropagation()
            void handleCreateFolder(e)
          }}
          className="flex items-center gap-2 rounded-full bg-background p-1.5"
        >
          <Input
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="اسم المجلد الجديد (مثال: categories)"
            disabled={busy === "createFolder"}
            className="h-8 flex-1 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            autoFocus
          />
          <Button
            type="submit"
            size="sm"
            disabled={busy === "createFolder" || !newFolderName.trim()}
            className="h-8 rounded-full px-3.5 text-xs shadow-none"
          >
            {busy === "createFolder" ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              "إنشاء"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 rounded-full bg-muted/60 hover:bg-muted"
            onClick={() => {
              setCreatingFolder(false)
              setNewFolderName("")
            }}
            disabled={busy === "createFolder"}
          >
            <XIcon className="size-4" />
          </Button>
        </form>
      )}

      {/* Grid: Upload + Folders + Images */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isLocked}
          className={`flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border/80 p-2 text-center text-xs text-muted-foreground transition enabled:cursor-pointer enabled:hover:border-primary/40 enabled:hover:text-primary disabled:opacity-50 ${
            isEmpty ? "col-span-full min-h-32" : "aspect-square"
          } ${
            isDragging
              ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/20"
              : "bg-background"
          }`}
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

        {/* Folders */}
        {folders.map((dir) => (
          <button
            key={dir.path}
            type="button"
            onClick={() => navigateTo(dir.path)}
            disabled={isLocked}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl bg-background p-2 text-center transition hover:bg-background/70 disabled:opacity-50"
          >
            <FolderIcon className="size-7 text-primary/80" />
            <span className="w-full truncate text-[11px] font-medium">
              {dir.name}
            </span>
          </button>
        ))}

        {/* External Value */}
        {externalValue &&
          renderTile(externalValue, t("SELECTED_IMAGE"), { isExternal: true })}

        {/* Images */}
        {images.map((item) => renderTile(item.path, item.name))}

        {/* Loading Skeletons */}
        {isLoading &&
          folders.length === 0 &&
          images.length === 0 &&
          [0, 1, 2].map((key) => (
            <div
              key={key}
              className="aspect-square animate-pulse rounded-2xl bg-background"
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
        <AlertDialogContent className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col overflow-y-auto gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3">
          <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
            <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
                <Trash2Icon className="size-4" />
              </span>
              {deleteLabel ?? t("DELETE")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {t("CONFIRM_DELETE", { count: deleteTargets.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              type="button"
              className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted"
            >
              {t("CROP_CANCEL")}
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              className="h-9 rounded-full px-4 text-xs shadow-none"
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