"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { ArrowLeftIcon, HistoryIcon, SearchIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"

import { useRecentSearches } from "./search/use-recent-searches"
import { useSearchController } from "./search/use-search-controller"
import {
  addRecentSearch,
  clearRecentSearches,
} from "./search/recent-searches-store"
import { filterSuggestions, toPhraseList } from "./search/utils"
import { VoiceSearchButton } from "./voice-search-button"

interface MobileSearchScreenProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MobileSearchScreen({
  open,
  onOpenChange,
}: MobileSearchScreenProps) {
  const t = useTranslations("StoreHeader")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="start-0 end-0 top-0 bottom-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 ring-0 rtl:translate-x-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t("searchScreenTitle")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("searchScreenDescription")}
        </DialogDescription>
        {/* محتوى مستقل: إغلاق النافذة يفكّكه فينظّف الصوت والمؤقتات */}
        <MobileSearchPanel onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function MobileSearchPanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("StoreHeader")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const recent = useRecentSearches()

  const search = useSearchController({
    onCommit: (term) => {
      addRecentSearch(term)
      onClose()
    },
    onEmptySubmit: () => inputRef.current?.focus(),
  })
  const { isListening } = search.voice

  const phrases = React.useMemo(
    () => toPhraseList(t.raw("searchPlaceholders")),
    [t]
  )
  const suggestions = filterSuggestions(phrases, search.query)

  // نلغي الصوت والمؤقت فوراً، دون انتظار انتهاء حركة إغلاق النافذة
  const close = () => {
    search.reset()
    onClose()
  }

  const selectTerm = (term: string) => {
    inputRef.current?.blur()
    search.submit(term)
  }

  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          inputRef.current?.blur()
          search.submit()
        }}
        className="flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label={t("searchClose")}
        >
          <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
        </Button>

        <Input
          ref={inputRef}
          autoFocus
          type="search"
          name="q"
          enterKeyHint="search"
          autoComplete="off"
          value={search.query}
          onChange={(e) => search.changeQuery(e.target.value)}
          placeholder={isListening ? t("voiceListening") : t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="h-10 min-w-0 flex-1 text-base md:text-base [&::-webkit-search-cancel-button]:hidden"
        />

        {search.query !== "" && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              search.changeQuery("")
              inputRef.current?.focus()
            }}
            aria-label={t("searchClear")}
          >
            <XIcon aria-hidden="true" />
          </Button>
        )}

        {search.voice.isSupported && (
          <VoiceSearchButton
            isListening={isListening}
            onToggle={() => {
              inputRef.current?.blur()
              search.voice.toggle()
            }}
          />
        )}

        <Button type="submit" variant="ghost" size="icon" aria-label={t("search")}>
          <SearchIcon aria-hidden="true" />
        </Button>
      </form>

      <p role="status" className="sr-only">
        {isListening ? t("voiceListening") : ""}
      </p>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {recent.length > 0 && (
          <section className="mb-4">
            <div className="flex items-center justify-between gap-2 ps-3">
              <h3 className="text-sm font-medium">{t("recentSearches")}</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearRecentSearches()
                  inputRef.current?.focus()
                }}
              >
                {t("clearRecentSearches")}
              </Button>
            </div>
            <TermList terms={recent} icon={HistoryIcon} onSelect={selectTerm} />
          </section>
        )}

        <section>
          <h3 className="px-3 py-1 text-sm font-medium">
            {t("suggestedSearches")}
          </h3>
          {suggestions.length > 0 ? (
            <TermList
              terms={suggestions}
              icon={SearchIcon}
              onSelect={selectTerm}
            />
          ) : (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              {t("noSuggestions")}
            </p>
          )}
        </section>
      </div>
    </>
  )
}

interface TermListProps {
  terms: string[]
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  onSelect: (term: string) => void
}

function TermList({ terms, icon: Icon, onSelect }: TermListProps) {
  return (
    <ul>
      {terms.map((term) => (
        <li key={term}>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onSelect(term)}
            className="h-11 w-full justify-start gap-3 px-3 font-normal"
          >
            <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
            <span dir="auto" className="truncate">
              {term}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  )
}
