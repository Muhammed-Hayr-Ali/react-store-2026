"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ClockIcon,
  CornerDownLeftIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { usePathname, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"

const STORAGE_KEY = "marketna_store_search_history_v1"
const MAX_HISTORY_ITEMS = 8
const SIDE_MARGIN_PX = 12

interface StoreSearchOverlayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function readSearchHistory(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, MAX_HISTORY_ITEMS)
  } catch {
    return []
  }
}

function writeSearchHistory(items: string[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS))
    )
  } catch {
    // تجاهل أخطاء التخزين في وضع التصفح الخاص
  }
}

function useKeyboardOffset(enabled: boolean) {
  const [offset, setOffset] = React.useState({ bottom: 0, maxHeight: 0 })

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return
    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const keyboardHeight = Math.max(
        0,
        Math.round(window.innerHeight - vv.height - vv.offsetTop)
      )
      const availableHeight = Math.max(220, Math.round(vv.height - 24))
      setOffset({ bottom: keyboardHeight, maxHeight: availableHeight })
    }

    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("resize", update)

    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [enabled])

  return offset
}

export function StoreSearchOverlay({
  open,
  onOpenChange,
}: StoreSearchOverlayProps) {
  const t = useTranslations("StoreHeader")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const isMobile = useIsMobile()
  const isRtl = locale === "ar"

  const inputRef = React.useRef<HTMLInputElement>(null)
  const previousPathnameRef = React.useRef(pathname)

  const [query, setQuery] = React.useState("")
  const [history, setHistory] = React.useState<string[]>([])
  const [isFocused, setIsFocused] = React.useState(false)

  const keyboardOffset = useKeyboardOffset(open && isMobile)

  const bottomMargin =
    keyboardOffset.bottom > 0
      ? keyboardOffset.bottom + SIDE_MARGIN_PX
      : SIDE_MARGIN_PX

  // تحميل السجل عند فتح النافذة وتركيز الإدخال داخل callback غير متزامن
  React.useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      setHistory(readSearchHistory())
      inputRef.current?.focus()
      setIsFocused(true)
    }, 90)
    return () => window.clearTimeout(timer)
  }, [open])

  // إغلاق تلقائي بعد الانتقال إلى صفحة البحث أو تغيّر المسار
  React.useEffect(() => {
    if (previousPathnameRef.current !== pathname) {
      previousPathnameRef.current = pathname
      if (open) {
        onOpenChange(false)
        window.setTimeout(() => {
          setIsFocused(false)
        }, 0)
      }
    }
  }, [pathname, open, onOpenChange])

  const saveToHistory = React.useCallback((term: string) => {
    const cleaned = term.trim()
    if (!cleaned) return
    setHistory((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_HISTORY_ITEMS)
      writeSearchHistory(next)
      return next
    })
  }, [])

  const removeHistoryItem = (term: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item !== term)
      writeSearchHistory(next)
      return next
    })
  }

  const clearAllHistory = () => {
    setHistory([])
    writeSearchHistory([])
  }

  const executeSearch = (rawTerm: string) => {
    const cleaned = rawTerm.trim()
    if (!cleaned) return
    saveToHistory(cleaned)
    setQuery(cleaned)
    setIsFocused(false)
    onOpenChange(false)

    const target = `${APP_ROUTES.SEARCH}?q=${encodeURIComponent(cleaned)}`
    router.push(target)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    executeSearch(query)
  }

  const filteredHistory = React.useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return history
    return history.filter((item) => item.toLowerCase().includes(needle))
  }, [history, query])

  const showHistoryPanel = isFocused && filteredHistory.length > 0
  const SubmitArrow = isRtl ? ArrowLeftIcon : ArrowRightIcon

  const overlayBody = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* شريط البحث الكبسولي */}
      <form
        onSubmit={handleSubmit}
        className={cn(
          "flex shrink-0 items-center gap-2 border-b border-border/60",
          isMobile ? "px-1 pb-3" : "px-3.5 py-3"
        )}
      >
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
          <SearchIcon className="size-4" />
        </div>

        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => {
            setHistory(readSearchHistory())
            setIsFocused(true)
          }}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("search")}
          className="h-10 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/75 sm:h-9 sm:text-sm"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("")
              inputRef.current?.focus()
            }}
            aria-label={t("clear")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        )}

        <Button
          type="submit"
          size="sm"
          disabled={!query.trim()}
          className="h-9 shrink-0 gap-1.5 rounded-full px-3.5 text-xs font-medium"
        >
          <span>{t("search")}</span>
          <SubmitArrow className="size-3.5" />
        </Button>
      </form>

      {/* لوحة سجل البحث عند التركيز */}
      <div
        className={cn(
          "grid min-h-0 transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none",
          showHistoryPanel
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className={cn(isMobile ? "px-1 pt-2.5 pb-1" : "px-3.5 py-3")}>
            <div className="mb-1.5 flex items-center justify-between px-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <ClockIcon className="size-3.5" />
                <span>{t("recentSearches")}</span>
              </span>

              <button
                type="button"
                onClick={clearAllHistory}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2Icon className="size-3" />
                <span>{t("clearAll")}</span>
              </button>
            </div>

            <ul className="max-h-40 divide-y divide-border/40 overflow-y-auto rounded-2xl border border-border/50 bg-muted/25 sm:max-h-64">
              {filteredHistory.map((item) => (
                <li
                  key={item}
                  className="group flex items-center justify-between gap-2 px-2 py-0.5 transition-colors hover:bg-muted/60"
                >
                  <button
                    type="button"
                    onClick={() => executeSearch(item)}
                    className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1 text-start text-sm text-foreground/90"
                  >
                    <ClockIcon className="size-3.5 shrink-0 text-muted-foreground/70" />
                    <span className="truncate">{item}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeHistoryItem(item)
                    }}
                    aria-label={t("removeFromHistory", { query: item })}
                    title={t("removeFromHistory", { query: item })}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-destructive/12 hover:text-destructive sm:size-7"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* تلميح خفيف أسفل النافذة */}
      <div
        className={cn(
          "flex shrink-0 items-center justify-between text-[11px] text-muted-foreground",
          isMobile
            ? "mt-2.5 rounded-2xl bg-muted/35 px-3.5 py-2"
            : "border-t border-border/50 bg-muted/30 px-4 py-2"
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          <CornerDownLeftIcon className="size-3" />
          <span>{t("pressEnterToSearch")}</span>
        </span>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="rounded-md px-1.5 py-0.5 font-medium hover:bg-muted hover:text-foreground"
        >
          {t("close")}
        </button>
      </div>
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setIsFocused(false)
          onOpenChange(nextOpen)
        }}
      >
        <BottomSheetContent
          dir={isRtl ? "rtl" : "ltr"}
          ariaLabel={t("search")}
          style={{
            marginBottom: `${bottomMargin}px`,
            maxHeight:
              keyboardOffset.maxHeight > 0
                ? `${Math.max(200, keyboardOffset.maxHeight - bottomMargin)}px`
                : `calc(100dvh - ${SIDE_MARGIN_PX * 2}px)`,
          }}
          className="flex flex-col transition-[margin-bottom,max-height] duration-150 ease-out"
        >
          <BottomSheetHeader className="shrink-0 pb-1">
            <BottomSheetTitle className="text-base font-semibold">
              {t("search")}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {overlayBody}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setIsFocused(false)
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "top-[14%] w-[min(94vw,40rem)] translate-y-0 gap-0 overflow-hidden rounded-3xl border border-border/70 bg-background/95 p-0 shadow-2xl backdrop-blur-md [&>button]:hidden",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97] data-[state=open]:slide-in-from-top-3 data-[state=open]:duration-250",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.97] data-[state=closed]:slide-out-to-top-2 data-[state=closed]:duration-200",
          "motion-reduce:transition-none motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none"
        )}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{t("search")}</DialogTitle>
        </DialogHeader>
        {overlayBody}
      </DialogContent>
    </Dialog>
  )
}