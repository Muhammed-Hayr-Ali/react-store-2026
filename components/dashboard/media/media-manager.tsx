"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckCheckIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  HomeIcon,
  Loader2Icon,
  MoreVerticalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react"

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
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { ImageCropDialog } from "@/components/shared/image-crop-dialog"
import { StorageImage } from "@/components/shared/storage-image"
import {
  manageStorageFolder,
  type FolderEntry,
  type FolderStats,
} from "@/lib/actions/storage/folder-actions"
import { deleteBucketImages, uploadBucketImage } from "@/lib/actions/storage"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { cn } from "@/lib/utils"

const AVAILABLE_BUCKETS = [
  "public",
  "brands",
  "categories",
  "promo-banners",
  "avatars",
  "products",
] as const

interface MediaManagerProps {
  initialBucket: string
  initialFolder: string
  initialItems: FolderEntry[]
  initialStats: FolderStats
  header?: React.ReactNode
}

function HeaderAction({
  label,
  onClick,
  disabled,
  className = "",
  children,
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
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          className={cn(
            "size-8 shrink-0 rounded-full bg-muted/60 hover:bg-muted",
            className
          )}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="rounded-xl text-xs">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

async function downloadFile(url: string, fileName: string) {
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

export function MediaManager({
  initialBucket,
  initialFolder,
  initialItems,
  initialStats,
  header,
}: MediaManagerProps) {
  const t = useTranslations("MediaManagement")
  const errorT = useTranslations("ActionErrors")

  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const requestRef = React.useRef(0)

  const [bucket, setBucket] = React.useState(initialBucket)
  const [folder, setFolder] = React.useState(initialFolder)
  const [items, setItems] = React.useState<FolderEntry[]>(initialItems)
  const [stats, setStats] = React.useState<FolderStats>(initialStats)
  const [selected, setSelected] = React.useState<string[]>([])

  const [folderForm, setFolderForm] = React.useState<{
    mode: "create" | "rename" | "copy"
    target: string
    value: string
  } | null>(null)
  const [deleteRequest, setDeleteRequest] = React.useState<
    { folder: string } | { files: string[] } | null
  >(null)

  const [cropSrc, setCropSrc] = React.useState<string | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [busy, setBusy] = React.useState<
    "upload" | "download" | "mutate" | null
  >(null)

  React.useEffect(() => {
    if (!cropSrc) return
    return () => URL.revokeObjectURL(cropSrc)
  }, [cropSrc])

  const showError = (code?: string) =>
    toast.error(errorT(getActionErrorKey(code)))

  const loadFolder = async (targetBucket: string, targetFolder: string) => {
    const requestId = ++requestRef.current
    setIsLoading(true)
    try {
      const target = { bucket: targetBucket, folder: targetFolder }
      const [listRes, statsRes] = await Promise.all([
        manageStorageFolder({ action: "list", ...target }),
        manageStorageFolder({ action: "stats", ...target }),
      ])
      if (requestId !== requestRef.current) return

      if (!listRes.success || listRes.data.action !== "list") {
        showError(listRes.success ? undefined : listRes.error)
        return
      }

      setItems(listRes.data.items)
      setSelected([])

      if (statsRes.success && statsRes.data.action === "stats") {
        setStats(statsRes.data.stats)
      }
    } finally {
      if (requestId === requestRef.current) setIsLoading(false)
    }
  }

  const openLocation = (nextBucket: string, nextFolder: string) => {
    setBucket(nextBucket)
    setFolder(nextFolder)
    setItems([])
    setSelected([])
    void loadFolder(nextBucket, nextFolder)
  }

  const refresh = () => loadFolder(bucket, folder)

  const folders = items.filter((item) => item.kind === "folder")
  const files = items.filter((item) => item.kind === "file")
  const selectedFiles = files.filter((file) => selected.includes(file.path))
  const allSelected = files.length > 0 && selectedFiles.length === files.length
  const breadcrumbs = folder ? folder.split("/") : []
  const isBusy = isLoading || busy !== null
  const isEmpty = !isLoading && folders.length === 0 && files.length === 0
  const totalEntriesCount = folders.length + files.length

  const toggleFile = (path: string) =>
    setSelected((prev) =>
      prev.includes(path)
        ? prev.filter((item) => item !== path)
        : [...prev, path]
    )

  const selectFile = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      showError("INVALID_IMAGE_FILE_TYPE")
      return
    }
    setCropSrc(URL.createObjectURL(file))
  }

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files?.[0])
    event.target.value = ""
  }

  const canDrop = !isBusy && cropSrc === null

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
      formData.set("prefix", "media")
      if (folder) formData.set("folder", folder)

      const uploaded = await uploadBucketImage(formData)
      if (!uploaded.success) {
        showError(uploaded.error)
        return
      }

      setCropSrc(null)
      toast.success(t("IMAGE_UPLOADED"))
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  const handleDownload = async () => {
    setBusy("download")
    try {
      for (const file of selectedFiles) {
        if (file.publicUrl) await downloadFile(file.publicUrl, file.name)
      }
    } finally {
      setBusy(null)
    }
  }

  const handleFolderSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!folderForm || busy) return
    const value = folderForm.value.trim()
    if (!value) return

    const { mode, target } = folderForm
    setBusy("mutate")
    try {
      const res = await manageStorageFolder(
        mode === "create"
          ? { action: "create", bucket, folder, newName: value }
          : mode === "rename"
            ? { action: "rename", bucket, folder: target, newName: value }
            : { action: "copy", bucket, folder: target, targetFolder: value }
      )
      if (!res.success) {
        showError(res.error)
        return
      }

      setFolderForm(null)
      toast.success(
        t(
          mode === "create"
            ? "FOLDER_CREATED"
            : mode === "rename"
              ? "FOLDER_RENAMED"
              : "FOLDER_COPIED"
        )
      )
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteRequest || busy) return
    const request = deleteRequest

    setDeleteRequest(null)
    setBusy("mutate")
    try {
      const res =
        "folder" in request
          ? await manageStorageFolder({
              action: "delete",
              bucket,
              folder: request.folder,
              recursive: true,
            })
          : await deleteBucketImages({ bucket, paths: request.files })
      if (!res.success) {
        showError(res.error)
        return
      }

      toast.success(t("folder" in request ? "FOLDER_DELETED" : "FILES_DELETED"))
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  const formTitle = !folderForm
    ? ""
    : folderForm.mode === "create"
      ? t("CREATE_FOLDER_DIALOG_TITLE")
      : folderForm.mode === "rename"
        ? t("RENAME_FOLDER")
        : t("COPY_FOLDER")

  const formDescription = !folderForm
    ? ""
    : folderForm.mode === "create"
      ? t("CREATE_FOLDER_DIALOG_DESCRIPTION", {
          location: folder ? `${bucket}/${folder}` : bucket,
        })
      : folderForm.mode === "rename"
        ? t("RENAME_FOLDER_LABEL", { name: folderForm.target })
        : t("COPY_FOLDER_LABEL", { name: folderForm.target })

  const displayFoldersCount =
    totalEntriesCount > 0 ? folders.length : (stats.fileCount ?? 0)
  const displayFilesCount =
    totalEntriesCount > 0 ? files.length : (stats.fileCount ?? 0)

  return (
    <TooltipProvider delayDuration={150}>
      <div className="w-full min-w-0 space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
        {header && <div className="px-1">{header}</div>}

        <section
          aria-label={t("PAGE_TITLE")}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="relative overflow-hidden rounded-3xl bg-background"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInput}
            className="hidden"
          />

          <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border/50 px-3 py-2.5 sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={bucket}
                onValueChange={(next) => openLocation(next, "")}
                disabled={busy !== null}
              >
                <SelectTrigger
                  aria-label={t("BUCKET_LABEL")}
                  className="h-9 w-36 rounded-full border-0 bg-muted/60 px-3.5 text-xs font-medium shadow-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  {AVAILABLE_BUCKETS.map((name) => (
                    <SelectItem
                      key={name}
                      value={name}
                      className="rounded-xl text-xs"
                    >
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <span className="hidden rounded-full bg-muted/45 px-2.5 py-1 text-[11px] text-muted-foreground tabular-nums sm:inline-flex">
                {displayFoldersCount} · {displayFilesCount}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <HeaderAction
                label={t("CREATE_FOLDER")}
                onClick={() =>
                  setFolderForm({ mode: "create", target: "", value: "" })
                }
                disabled={isBusy}
              >
                <FolderPlusIcon className="size-4" />
              </HeaderAction>

              {files.length > 0 && (
                <HeaderAction
                  label={allSelected ? t("DESELECT_ALL") : t("SELECT_ALL")}
                  onClick={() =>
                    setSelected(
                      allSelected ? [] : files.map((file) => file.path)
                    )
                  }
                  disabled={isBusy}
                >
                  <CheckCheckIcon
                    className={cn("size-4", allSelected && "text-primary")}
                  />
                </HeaderAction>
              )}

              <HeaderAction
                label={t("REFRESH")}
                onClick={() => void refresh()}
                disabled={isBusy}
              >
                <RefreshCwIcon
                  className={cn("size-4", isLoading && "animate-spin")}
                />
              </HeaderAction>
            </div>
          </div>

          <div className="space-y-3 p-3 sm:p-4">
            <div
              className={cn(
                "flex min-h-10 flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-1.5 text-xs",
                selectedFiles.length > 0
                  ? "bg-primary/10 text-foreground"
                  : "bg-muted/40"
              )}
            >
              {selectedFiles.length > 0 ? (
                <>
                  <div className="flex items-center gap-2">
                    <HeaderAction
                      label={t("CLEAR_SELECTION")}
                      onClick={() => setSelected([])}
                      disabled={isBusy}
                      className="size-7 bg-background/80"
                    >
                      <XIcon className="size-3.5" />
                    </HeaderAction>
                    <span className="font-medium">
                      {t("SELECTED_COUNT", { count: selectedFiles.length })}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <HeaderAction
                      label={t("DOWNLOAD")}
                      onClick={() => void handleDownload()}
                      disabled={isBusy}
                      className="size-7 bg-background/80"
                    >
                      {busy === "download" ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <DownloadIcon className="size-3.5" />
                      )}
                    </HeaderAction>
                    <HeaderAction
                      label={t("DELETE_SELECTED")}
                      onClick={() =>
                        setDeleteRequest({
                          files: selectedFiles.map((file) => file.path),
                        })
                      }
                      disabled={isBusy}
                      className="size-7 bg-background/80 text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                    </HeaderAction>
                  </div>
                </>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-0.5">
                  <button
                    type="button"
                    onClick={() => openLocation(bucket, "")}
                    disabled={!folder || busy !== null}
                    className={cn(
                      "flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 transition",
                      !folder
                        ? "bg-background font-medium text-foreground"
                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                    )}
                  >
                    <HomeIcon className="size-3.5" />
                    <span>{bucket}</span>
                  </button>

                  {breadcrumbs.map((segment, index) => {
                    const targetPath = breadcrumbs.slice(0, index + 1).join("/")
                    const isCurrent = index === breadcrumbs.length - 1
                    return (
                      <React.Fragment key={targetPath}>
                        <ChevronRightIcon className="size-3 shrink-0 text-muted-foreground rtl:rotate-180" />
                        <button
                          type="button"
                          onClick={() => openLocation(bucket, targetPath)}
                          disabled={isCurrent || busy !== null}
                          aria-current={isCurrent ? "page" : undefined}
                          className={cn(
                            "cursor-pointer rounded-full px-2.5 py-1 transition",
                            isCurrent
                              ? "bg-background font-medium text-foreground"
                              : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                          )}
                        >
                          {segment}
                        </button>
                      </React.Fragment>
                    )
                  })}
                </div>
              )}
            </div>

            <div
              className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6"
              aria-busy={isLoading}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border/80 bg-muted/25 p-3 text-center text-xs text-muted-foreground transition enabled:cursor-pointer enabled:hover:border-primary/40 enabled:hover:bg-muted/45 enabled:hover:text-primary disabled:opacity-50",
                  isEmpty ? "col-span-full min-h-36" : "aspect-square",
                  isDragging && "border-primary bg-primary/5 text-primary"
                )}
              >
                {busy === "upload" ? (
                  <Loader2Icon className="size-5 animate-spin" />
                ) : (
                  <PlusIcon className="size-5" />
                )}
                <span className="font-medium">
                  {busy === "upload" ? t("UPLOADING") : t("UPLOAD_IMAGE")}
                </span>
                {isEmpty && busy !== "upload" && (
                  <span className="text-[11px] opacity-80">
                    {t("DROP_HINT")}
                  </span>
                )}
              </button>

              {folders.map((entry) => (
                <div
                  key={entry.path}
                  className="relative flex aspect-square flex-col justify-between rounded-2xl bg-muted/45 p-2.5 transition hover:bg-muted/70"
                >
                  <div className="flex justify-end">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 shrink-0 rounded-full text-muted-foreground hover:bg-background/80"
                          disabled={isBusy}
                          aria-label={t("FOLDER_ACTIONS")}
                        >
                          <MoreVerticalIcon className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-44 rounded-2xl"
                      >
                        <DropdownMenuItem
                          className="cursor-pointer gap-2 rounded-xl text-xs"
                          onClick={() =>
                            setFolderForm({
                              mode: "rename",
                              target: entry.path,
                              value: entry.name,
                            })
                          }
                        >
                          <PencilIcon className="size-3.5" />
                          {t("RENAME_FOLDER")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="cursor-pointer gap-2 rounded-xl text-xs"
                          onClick={() =>
                            setFolderForm({
                              mode: "copy",
                              target: entry.path,
                              value: `${entry.path}-copy`,
                            })
                          }
                        >
                          <CopyIcon className="size-3.5" />
                          {t("COPY_FOLDER")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="cursor-pointer gap-2 rounded-xl text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
                          onClick={() =>
                            setDeleteRequest({ folder: entry.path })
                          }
                        >
                          <Trash2Icon className="size-3.5" />
                          {t("DELETE_FOLDER")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <button
                    type="button"
                    onClick={() => openLocation(bucket, entry.path)}
                    disabled={busy !== null}
                    className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 text-center disabled:opacity-50"
                  >
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-background/85 text-primary">
                      <FolderIcon className="size-5" />
                    </span>
                    <span className="w-full truncate text-[11px] font-medium text-foreground">
                      {entry.name}
                    </span>
                  </button>
                </div>
              ))}

              {files.map((file) => {
                const isSelected = selected.includes(file.path)
                const isImage = file.mimeType?.startsWith("image/") ?? true

                return (
                  <div key={file.path} className="relative space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleFile(file.path)}
                      disabled={busy !== null}
                      aria-pressed={isSelected}
                      title={file.name}
                      className={cn(
                        "relative block aspect-square w-full cursor-pointer overflow-hidden rounded-2xl bg-muted/60 transition",
                        isSelected
                          ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                          : "hover:ring-1 hover:ring-border"
                      )}
                    >
                      {isImage && (file.publicUrl || file.path) ? (
                        <StorageImage
                          src={file.publicUrl ?? file.path}
                          bucket={bucket}
                          alt=""
                          nativeImg
                          loading="lazy"
                          draggable={false}
                          className="size-full object-cover"
                        />
                      ) : (
                        <FileIcon className="absolute inset-0 m-auto size-7 text-muted-foreground" />
                      )}
                      {isSelected && (
                        <span className="pointer-events-none absolute end-2 bottom-2 rounded-full bg-primary p-1 text-primary-foreground">
                          <CheckIcon className="size-3" />
                        </span>
                      )}
                    </button>
                    <span className="block truncate px-1 text-[11px] text-muted-foreground">
                      {file.name}
                    </span>
                  </div>
                )
              })}

              {isLoading &&
                totalEntriesCount === 0 &&
                [0, 1, 2].map((key) => (
                  <div
                    key={key}
                    className="aspect-square animate-pulse rounded-2xl bg-muted/60"
                  />
                ))}
            </div>

            {!isLoading && isEmpty && (
              <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-muted/30 py-2.5 text-xs text-muted-foreground">
                <FolderOpenIcon className="size-3.5 opacity-60" />
                <span>{t("EMPTY_FOLDER")}</span>
              </div>
            )}
          </div>

          {isDragging && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-primary bg-background/90 text-primary">
              <UploadCloudIcon className="size-8" />
              <p className="text-xs font-semibold">{t("DROP_HERE")}</p>
            </div>
          )}
        </section>

        <Dialog
          open={folderForm !== null}
          onOpenChange={(open: boolean) => {
            if (!open && !busy) setFolderForm(null)
          }}
        >
          <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3">
            <DialogHeader className="rounded-3xl bg-background px-5 py-4 pe-12 text-start">
              <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
                  {folderForm?.mode === "rename" ? (
                    <PencilIcon className="size-4" />
                  ) : folderForm?.mode === "copy" ? (
                    <CopyIcon className="size-4" />
                  ) : (
                    <FolderPlusIcon className="size-4" />
                  )}
                </span>
                {formTitle}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {formDescription}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleFolderSubmit} className="contents">
              <DialogBody
                className="rounded-3xl bg-background"
                contentClassName="px-5 py-4"
              >
                <Field>
                  <FieldLabel htmlFor="media-folder-name" className="text-xs">
                    {folderForm?.mode === "copy"
                      ? t("TARGET_FOLDER_PATH_LABEL")
                      : t("NEW_FOLDER_NAME_LABEL")}
                  </FieldLabel>
                  <Input
                    id="media-folder-name"
                    value={folderForm?.value ?? ""}
                    onChange={(event) => {
                      const { value } = event.target
                      setFolderForm((prev) => prev && { ...prev, value })
                    }}
                    placeholder={
                      folderForm?.mode === "copy"
                        ? t("TARGET_FOLDER_PATH_PLACEHOLDER")
                        : t("NEW_FOLDER_PLACEHOLDER")
                    }
                    disabled={busy !== null}
                    autoFocus
                    autoComplete="off"
                    className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                  />
                </Field>
              </DialogBody>

              <DialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFolderForm(null)}
                  disabled={busy !== null}
                  className="h-9 rounded-full bg-muted/60 px-4 text-xs hover:bg-muted"
                >
                  {t("CANCEL")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!folderForm?.value.trim() || busy !== null}
                  className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
                >
                  {busy === "mutate" && (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  )}
                  {folderForm?.mode === "create"
                    ? t("CREATE_FOLDER")
                    : t("CONFIRM")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={deleteRequest !== null}
          onOpenChange={(open: boolean) => {
            if (!open) setDeleteRequest(null)
          }}
        >
          <AlertDialogContent className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col overflow-y-auto gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3">
            <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
              <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
                  <Trash2Icon className="size-4" />
                </span>
                {deleteRequest && "folder" in deleteRequest
                  ? t("DELETE_FOLDER")
                  : t("DELETE_SELECTED")}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs break-words text-muted-foreground">
                {deleteRequest && "folder" in deleteRequest
                  ? t("DELETE_FOLDER_DESCRIPTION", {
                      name: deleteRequest.folder,
                    })
                  : t("DELETE_FILES_DESCRIPTION", {
                      count: deleteRequest?.files.length ?? 0,
                    })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
              <AlertDialogCancel className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted">
                {t("CANCEL")}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                className="h-9 rounded-full px-4 text-xs shadow-none"
                onClick={() => void handleDelete()}
              >
                {t("DELETE")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <ImageCropDialog
          open={cropSrc !== null}
          imageSrc={cropSrc}
          title={t("CROP_DIALOG_TITLE")}
          confirmLabel={t("CROP_CONFIRM")}
          cancelLabel={t("CROP_CANCEL")}
          processingLabel={t("CROP_PROCESSING")}
          onCancel={() => setCropSrc(null)}
          onConfirm={handleUpload}
        />
      </div>
    </TooltipProvider>
  )
}