
"use client"

/**
 * @file components/dashboard/shared/quick-note.tsx
 * @description عنصر كتابة ملاحظة سريعة محفوظة في localStorage داخل Popover مع دعم التراجع والنسخ والترجمات.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  CheckIcon,
  CopyIcon,
  RotateCcwIcon,
  StickyNoteIcon,
  Trash2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const DEFAULT_STORAGE_KEY = "dashboard_quick_note_v1"
const NOTE_STORAGE_EVENT = "dashboard:quick-note-change"

function subscribeToNoteStorage(storageKey: string, callback: () => void) {
  if (typeof window === "undefined") {
    return () => {}
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) {
      callback()
    }
  }

  const handleCustomEvent = (event: Event) => {
    const customEvent = event as CustomEvent<{ key?: string }>
    if (!customEvent.detail?.key || customEvent.detail.key === storageKey) {
      callback()
    }
  }

  window.addEventListener("storage", handleStorage)
  window.addEventListener(NOTE_STORAGE_EVENT, handleCustomEvent)

  return () => {
    window.removeEventListener("storage", handleStorage)
    window.removeEventListener(NOTE_STORAGE_EVENT, handleCustomEvent)
  }
}

function readNoteFromStorage(storageKey: string): string {
  if (typeof window === "undefined") return ""
  try {
    return window.localStorage.getItem(storageKey) ?? ""
  } catch {
    return ""
  }
}

function writeNoteToStorage(storageKey: string, value: string | null) {
  if (typeof window === "undefined") return
  try {
    if (value === null) {
      window.localStorage.removeItem(storageKey)
    } else {
      window.localStorage.setItem(storageKey, value)
    }
    window.dispatchEvent(
      new CustomEvent(NOTE_STORAGE_EVENT, { detail: { key: storageKey } })
    )
  } catch {
    // تجاهل أخطاء الوصول إلى التخزين المحلي في المتصفحات المقيدة
  }
}

interface QuickNotePopoverProps {
  children?: React.ReactElement
  className?: string
  storageKey?: string
  userId?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function QuickNotePopover({
  children,
  className,
  storageKey,
  userId,
  open: controlledOpen,
  onOpenChange,
}: QuickNotePopoverProps) {
  const t = useTranslations("QuickNotePopover")
  const locale = useLocale()
  const isRtl = ["ar", "fa", "ur", "he"].includes(
    locale.split("-")[0].toLowerCase()
  )
  const dir = isRtl ? "rtl" : "ltr"

  const resolvedStorageKey = React.useMemo(() => {
    if (storageKey) return storageKey
    return userId ? `${DEFAULT_STORAGE_KEY}_${userId}` : DEFAULT_STORAGE_KEY
  }, [storageKey, userId])

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isOpen = controlledOpen ?? uncontrolledOpen

  const note = React.useSyncExternalStore(
    React.useCallback(
      (onStoreChange) =>
        subscribeToNoteStorage(resolvedStorageKey, onStoreChange),
      [resolvedStorageKey]
    ),
    React.useCallback(
      () => readNoteFromStorage(resolvedStorageKey),
      [resolvedStorageKey]
    ),
    () => ""
  )

  const [copied, setCopied] = React.useState(false)
  const [lastClearedNote, setLastClearedNote] = React.useState<string | null>(
    null
  )
  const copyTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)
    },
    [controlledOpen, onOpenChange]
  )

  const handleChange = React.useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setCopied(false)
      setLastClearedNote(null)
      writeNoteToStorage(resolvedStorageKey, e.target.value)
    },
    [resolvedStorageKey]
  )

  const handleClear = React.useCallback(() => {
    if (!note) return
    setLastClearedNote(note)
    setCopied(false)
    writeNoteToStorage(resolvedStorageKey, null)
  }, [note, resolvedStorageKey])

  const handleUndoClear = React.useCallback(() => {
    if (lastClearedNote === null) return
    writeNoteToStorage(resolvedStorageKey, lastClearedNote)
    setLastClearedNote(null)
  }, [lastClearedNote, resolvedStorageKey])

  const handleCopy = React.useCallback(async () => {
    if (!note.trim()) return
    try {
      await navigator.clipboard.writeText(note)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false)
      }, 2000)
    } catch {
      setCopied(false)
    }
  }, [note])

  const hasNote = note.trim().length > 0

const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("TITLE")}
      className="relative size-8 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      <StickyNoteIcon className="size-4" />
      {hasNote && (
        <span
          aria-hidden
          className="absolute top-1.5 inset-e-1.5 size-1.5 rounded-full bg-primary ring-2 ring-background"
        />
      )}
      <span className="sr-only">{t("TITLE")}</span>
    </Button>
  )

  
  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        {isOpen ? (
          <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t("TITLE")}
            </TooltipContent>
          </Tooltip>
        )}
        <PopoverContent
          align="end"
          sideOffset={8}
          dir={dir}
          className={cn("w-72 p-3 sm:w-80", className)}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <StickyNoteIcon className="size-3.5 text-primary" />
              <p className="text-xs font-semibold">{t("TITLE")}</p>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {t("AUTO_SAVED")}
            </span>
          </div>

          <Textarea
            value={note}
            onChange={handleChange}
            placeholder={t("PLACEHOLDER")}
            aria-label={t("TITLE")}
            rows={5}
            className="resize-none text-xs leading-relaxed"
          />

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {t("CHAR_COUNT", { count: note.length })}
            </span>

            <div className="flex items-center gap-1">
              {!hasNote && lastClearedNote ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleUndoClear}
                  className="h-7 gap-1 px-2 text-[11px] text-primary"
                >
                  <RotateCcwIcon className="size-3" />
                  <span>{t("UNDO_BUTTON")}</span>
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopy}
                    disabled={!hasNote}
                    className="h-7 gap-1 px-2 text-[11px]"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="size-3 text-emerald-600" />
                        <span>{t("COPIED_BUTTON")}</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="size-3" />
                        <span>{t("COPY_BUTTON")}</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClear}
                    disabled={!hasNote}
                    className="h-7 gap-1 px-2 text-[11px] text-destructive hover:text-destructive"
                  >
                    <Trash2Icon className="size-3" />
                    <span>{t("CLEAR_BUTTON")}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  )
}