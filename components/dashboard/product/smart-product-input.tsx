/**
 * @file components/dashboard/product/smart-product-input.tsx
 * @role Conversational product entry covering every product property, with a
 *       live draft preview. Category choices and quick replies are tappable.
 *       Applying writes only the fields that changed since the last apply, so
 *       manual form edits are not overwritten. Nothing is saved from here.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  LoaderCircleIcon,
  RefreshCwIcon,
  SendHorizontalIcon,
  SparklesIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { Category } from "@/lib/actions/categories"
import type { BrandRecord } from "@/lib/actions/brands/types"
import {
  parseProductAssistantDraft,
  resolveProductAssistantReferences,
} from "@/lib/actions/products"
import {
  createEmptyProductAssistantDraft,
  diffProductAssistantDrafts,
  type ProductAssistantValueField,
} from "@/lib/actions/products/product-assistant-draft"
import {
  PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH,
  PRODUCT_ASSISTANT_REFERENCE_LIST_MAX,
} from "@/lib/actions/products/schemas"
import type { ProductAssistantDraft } from "@/lib/actions/products/types"

import {
  ProductDraftPreview,
  type DraftPreviewField,
} from "./product-draft-preview"

export interface ProductAssistantReferenceItem {
  id: string
  name: string
  name_ar?: string | null
  parent_id?: string | null
  is_active?: boolean | null
}

interface SmartProductInputProps {
  categories: readonly ProductAssistantReferenceItem[]
  brands: readonly ProductAssistantReferenceItem[]
  onApply: (
    draft: ProductAssistantDraft,
    references: { category: Category | null; brand: BrandRecord | null },
    changedFields: ProductAssistantValueField[]
  ) => void
  /** Lets the page warn before losing a draft that was not applied. */
  onPendingChange?: (hasPendingChanges: boolean) => void
  onReview?: () => void
  disabled?: boolean
}

type AssistantMessage = {
  role: "user" | "assistant"
  content: string
}

const HISTORY_LIMIT = 30
const UNDO_LIMIT = 20

function normalizeReply(value: string, locale: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase(locale)
}

export function SmartProductInput({
  categories,
  brands,
  onApply,
  onPendingChange,
  onReview,
  disabled = false,
}: SmartProductInputProps) {
  const locale = useLocale()
  const t = useTranslations("SmartProductEntry")
  const tErrors = useTranslations("ActionErrors")
  const assistantLocale: "ar" | "en" = locale.startsWith("ar") ? "ar" : "en"
  const isRtl = assistantLocale === "ar"

  const [history, setHistory] = React.useState<AssistantMessage[]>(() => [
    { role: "assistant", content: t("WELCOME") },
  ])
  const [draft, setDraft] = React.useState<ProductAssistantDraft | null>(null)
  const [appliedDraft, setAppliedDraft] =
    React.useState<ProductAssistantDraft | null>(null)
  const [undoCount, setUndoCount] = React.useState(0)
  const [messageText, setMessageText] = React.useState("")
  const [isParsing, setIsParsing] = React.useState(false)
  const [isApplying, setIsApplying] = React.useState(false)
  /** `undefined` = picker closed; `null` = root level. */
  const [pickerParentId, setPickerParentId] = React.useState<
    string | null | undefined
  >(undefined)
  /** `undefined` = not waiting for a new category name. */
  const [newCategoryParentId, setNewCategoryParentId] = React.useState<
    string | null | undefined
  >(undefined)
  const [failedMessage, setFailedMessage] = React.useState<string | null>(null)

  // Refs mirror state that async handlers must read without stale closures.
  const historyRef = React.useRef(history)
  const draftRef = React.useRef<ProductAssistantDraft | null>(null)
  const appliedRef = React.useRef<ProductAssistantDraft | null>(null)
  const undoStackRef = React.useRef<(ProductAssistantDraft | null)[]>([])
  const historyContainerRef = React.useRef<HTMLDivElement | null>(null)
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null)
  const mountedRef = React.useRef(false)
  const isBusyRef = React.useRef(false)

  const isBusy = disabled || isParsing || isApplying
  const awaitingNewCategoryName = newCategoryParentId !== undefined
  const hasPendingChanges =
    diffProductAssistantDrafts(appliedDraft, draft).length > 0

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  React.useEffect(() => {
    onPendingChange?.(hasPendingChanges)
  }, [hasPendingChanges, onPendingChange])

  React.useEffect(() => {
    historyContainerRef.current?.scrollTo({
      top: historyContainerRef.current.scrollHeight,
      behavior: "smooth",
    })
  }, [history, isParsing, isApplying, pickerParentId, draft])

  const appendMessage = React.useCallback((message: AssistantMessage) => {
    const next = [...historyRef.current, message].slice(-HISTORY_LIMIT)
    historyRef.current = next
    setHistory(next)
  }, [])

  const say = React.useCallback(
    (content: string) => appendMessage({ role: "assistant", content }),
    [appendMessage]
  )

  const commitDraft = React.useCallback(
    (next: ProductAssistantDraft | null) => {
      draftRef.current = next
      setDraft(next)
    },
    []
  )

  const pushUndo = React.useCallback(() => {
    undoStackRef.current = [...undoStackRef.current, draftRef.current].slice(
      -UNDO_LIMIT
    )
    setUndoCount(undoStackRef.current.length)
  }, [])

  const closeCategoryFlow = React.useCallback(() => {
    setPickerParentId(undefined)
    setNewCategoryParentId(undefined)
  }, [])

  const displayName = React.useCallback(
    (item: ProductAssistantReferenceItem) =>
      assistantLocale === "ar" && item.name_ar ? item.name_ar : item.name,
    [assistantLocale]
  )

  /** "Parent › Child", so the model can tell similar sub-categories apart. */
  const categoryPath = React.useCallback(
    (category: ProductAssistantReferenceItem) => {
      const path: string[] = []
      const seen = new Set<string>()
      let current: ProductAssistantReferenceItem | undefined = category
      while (current && !seen.has(current.id)) {
        seen.add(current.id)
        path.unshift(displayName(current))
        const parentId: string | null | undefined = current.parent_id
        current = categories.find((item) => item.id === parentId)
      }
      return path.join(" › ")
    },
    [categories, displayName]
  )

  const categoriesForAi = React.useMemo(
    () =>
      categories
        .filter((category) => category.is_active !== false)
        .slice(0, PRODUCT_ASSISTANT_REFERENCE_LIST_MAX)
        .map((category) => ({
          id: category.id,
          name: categoryPath(category),
        })),
    [categories, categoryPath]
  )

  const brandsForAi = React.useMemo(
    () =>
      brands
        .slice(0, PRODUCT_ASSISTANT_REFERENCE_LIST_MAX)
        .map((brand) => ({ id: brand.id, name: displayName(brand) })),
    [brands, displayName]
  )

  const childCategories = React.useCallback(
    (parentId: string | null) =>
      categories.filter(
        (category) =>
          category.is_active !== false &&
          (parentId
            ? category.parent_id === parentId
            : !category.parent_id)
      ),
    [categories]
  )

  const applyDraft = React.useCallback(
    async (target: ProductAssistantDraft) => {
      setIsApplying(true)
      try {
        let references: {
          category: Category | null
          brand: BrandRecord | null
        } = { category: null, brand: null }

        if (target.new_category_name || target.new_brand_name) {
          const result = await resolveProductAssistantReferences({
            locale: assistantLocale,
            new_category_name: target.new_category_name,
            new_category_parent_id: target.new_category_parent_id,
            new_brand_name: target.new_brand_name,
          })
          if (!mountedRef.current) return
          if (!result.success) {
            say(tErrors(getActionErrorKey(result.error)))
            return
          }
          references = result.data
        }

        const resolved: ProductAssistantDraft = {
          ...target,
          category_id: references.category?.id ?? target.category_id,
          brand_id: references.brand?.id ?? target.brand_id,
          new_category_name: null,
          new_category_parent_id: null,
          new_brand_name: null,
        }
        onApply(
          resolved,
          references,
          diffProductAssistantDrafts(appliedRef.current, resolved)
        )
        appliedRef.current = resolved
        setAppliedDraft(resolved)
        commitDraft(resolved)
        say(t("APPLIED"))
      } catch (error) {
        console.error("[SmartProductInput] Applying product draft failed", error)
        if (mountedRef.current) say(tErrors("UNEXPECTED_ERROR"))
      } finally {
        if (mountedRef.current) setIsApplying(false)
      }
    },
    [assistantLocale, commitDraft, onApply, say, t, tErrors]
  )

  const restorePreviousDraft = React.useCallback(() => {
    const previous = undoStackRef.current.pop()
    setUndoCount(undoStackRef.current.length)
    if (previous === undefined) {
      say(t("NOTHING_TO_UNDO"))
      return
    }
    commitDraft(previous)
    closeCategoryFlow()
    say(t("UNDO_APPLIED"))
  }, [closeCategoryFlow, commitDraft, say, t])

  /** Sends one turn to the model. The user message must already be shown. */
  const requestAssistant = React.useCallback(
    async (message: string, previousHistory: AssistantMessage[]) => {
      setFailedMessage(null)
      setIsParsing(true)
      const fail = (content: string) => {
        say(content)
        setFailedMessage(message)
      }

      try {
        const result = await parseProductAssistantDraft({
          message,
          history: previousHistory.map((item) => ({
            role: item.role,
            content: item.content.slice(0, PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH),
          })),
          currentDraft: draftRef.current,
          locale: assistantLocale,
          categories: categoriesForAi,
          brands: brandsForAi,
        })
        if (!mountedRef.current) return

        if (!result.success) {
          const error =
            result.error === "VALIDATION_ERROR"
              ? (result.fieldErrors?.message?.[0] ?? result.error)
              : result.error
          fail(tErrors(getActionErrorKey(error)))
          return
        }

        const next = result.data
        if (next.intent === "undo") {
          restorePreviousDraft()
          return
        }

        if (next.intent === "reset") {
          if (draftRef.current) pushUndo()
          commitDraft(null)
          closeCategoryFlow()
          say(next.assistant_reply)
          return
        }

        if (diffProductAssistantDrafts(draftRef.current, next).length > 0) {
          pushUndo()
        }
        commitDraft(next)
        setPickerParentId(
          next.intent === "ask" &&
            next.next_step === "select_category" &&
            !next.category_id &&
            !next.new_category_name
            ? null
            : undefined
        )
        say(next.assistant_reply)

        if (next.intent === "apply") await applyDraft(next)
      } catch (error) {
        console.error("[SmartProductInput] Assistant request failed", error)
        if (mountedRef.current) fail(tErrors("UNEXPECTED_ERROR"))
      } finally {
        if (mountedRef.current) setIsParsing(false)
      }
    },
    [
      applyDraft,
      assistantLocale,
      brandsForAi,
      categoriesForAi,
      closeCategoryFlow,
      commitDraft,
      pushUndo,
      restorePreviousDraft,
      say,
      t,
      tErrors,
    ]
  )

  /** Runs one action at a time, even on very fast double taps. */
  const runExclusive = React.useCallback(
    async (action: () => Promise<void>) => {
      if (isBusyRef.current || disabled) return
      isBusyRef.current = true
      try {
        await action()
      } finally {
        isBusyRef.current = false
      }
    },
    [disabled]
  )

  const sendTurn = React.useCallback(
    (message: string, displayed = message) =>
      runExclusive(async () => {
        const previousHistory = historyRef.current
        appendMessage({ role: "user", content: displayed })
        await requestAssistant(message, previousHistory)
      }),
    [appendMessage, requestAssistant, runExclusive]
  )

  const setCategory = (
    changes: Pick<
      ProductAssistantDraft,
      "category_id" | "new_category_name" | "new_category_parent_id"
    >
  ) => {
    pushUndo()
    commitDraft({
      ...(draftRef.current ?? createEmptyProductAssistantDraft()),
      ...changes,
      next_step: "continue",
    })
    closeCategoryFlow()
  }

  const chooseCategory = (
    category: ProductAssistantReferenceItem,
    isParentChoice = false
  ) => {
    if (isBusyRef.current || disabled) return
    if (!isParentChoice && childCategories(category.id).length > 0) {
      setPickerParentId(category.id)
      return
    }
    setCategory({
      category_id: category.id,
      new_category_name: null,
      new_category_parent_id: null,
    })
    const name = displayName(category)
    void sendTurn(t("CATEGORY_SELECTED_TURN", { name }), name)
  }

  const handleSend = (rawMessage: string) => {
    const message = rawMessage.trim()
    if (!message || isBusy || isBusyRef.current) return
    setMessageText("")

    if (newCategoryParentId !== undefined) {
      const name = message.slice(0, 255)
      setCategory({
        category_id: null,
        new_category_name: name,
        new_category_parent_id: newCategoryParentId,
      })
      void sendTurn(t("NEW_CATEGORY_PROPOSED_TURN", { name }), name)
      return
    }

    // While the picker is open, only an exact category name selects it.
    // Anything else is a normal message for the assistant.
    if (pickerParentId !== undefined) {
      const reply = normalizeReply(message, assistantLocale)
      const match = childCategories(pickerParentId).find((category) =>
        [category.name, category.name_ar].some(
          (name) => name && normalizeReply(name, assistantLocale) === reply
        )
      )
      if (match) {
        chooseCategory(match)
        return
      }
      setPickerParentId(undefined)
    }

    void sendTurn(message)
  }

  const handleRetry = () => {
    if (!failedMessage) return
    const message = failedMessage
    void runExclusive(() =>
      // The failed message and its error are the last two history entries.
      requestAssistant(message, historyRef.current.slice(0, -2))
    )
  }

  const handleEditField = (field: DraftPreviewField) => {
    if (field === "category") {
      setNewCategoryParentId(undefined)
      setPickerParentId(null)
      return
    }
    closeCategoryFlow()
    setMessageText(t(`EDIT_${field.toUpperCase()}`))
    composerRef.current?.focus()
  }

  const handleReset = () => {
    if (isBusyRef.current || !draftRef.current) return
    pushUndo()
    commitDraft(null)
    closeCategoryFlow()
    setFailedMessage(null)
    say(t("RESET_DONE"))
  }

  const handleUndo = () => {
    if (!isBusyRef.current) restorePreviousDraft()
  }

  const handleApply = () => {
    const target = draftRef.current
    if (target) void runExclusive(() => applyDraft(target))
  }

  const selectedCategory = categories.find(
    (category) => category.id === draft?.category_id
  )
  const selectedBrand = brands.find((brand) => brand.id === draft?.brand_id)
  const categoryLabel = selectedCategory
    ? categoryPath(selectedCategory)
    : draft?.new_category_name
      ? t("NEW_REFERENCE", { name: draft.new_category_name })
      : null
  const brandLabel = selectedBrand
    ? displayName(selectedBrand)
    : draft?.new_brand_name
      ? t("NEW_REFERENCE", { name: draft.new_brand_name })
      : null

  const chipClassName = "h-8 rounded-full px-3 text-xs"

  const renderCategoryPicker = () => {
    if (pickerParentId === undefined) return null
    const parent = categories.find((category) => category.id === pickerParentId)
    return (
      <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
        <p className="text-xs font-medium">
          {parent
            ? t("CATEGORY_CHILD_PROMPT", { name: displayName(parent) })
            : t("CATEGORY_ROOT_PROMPT")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {childCategories(pickerParentId).map((category) => (
            <Button
              key={category.id}
              type="button"
              variant="outline"
              size="sm"
              className={chipClassName}
              disabled={isBusy}
              onClick={() => chooseCategory(category)}
            >
              {displayName(category)}
            </Button>
          ))}
          {parent && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className={chipClassName}
              disabled={isBusy}
              onClick={() => chooseCategory(parent, true)}
            >
              {t("CATEGORY_USE_PARENT_OPTION", { name: displayName(parent) })}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={chipClassName}
            disabled={isBusy}
            onClick={() => {
              setNewCategoryParentId(pickerParentId)
              setPickerParentId(undefined)
              say(t("CATEGORY_NAME_PROMPT"))
              composerRef.current?.focus()
            }}
          >
            + {t("CATEGORY_CREATE_OPTION")}
          </Button>
          {parent && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={chipClassName}
              onClick={() => setPickerParentId(parent.parent_id ?? null)}
            >
              {t("BACK")}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const quickReplies =
    draft &&
    !failedMessage &&
    pickerParentId === undefined &&
    !awaitingNewCategoryName &&
    history.at(-1)?.role === "assistant" &&
    history.at(-1)?.content === draft?.assistant_reply
      ? draft.quick_replies
      : []
  const starters =
    !draft && history.length === 1
      ? [t("STARTER_SIMPLE"), t("STARTER_VARIANTS")]
      : []

  return (
    <section className="min-w-0 space-y-3" dir={isRtl ? "rtl" : "ltr"}>
      <header className="flex items-center gap-2">
        <SparklesIcon className="size-4 text-primary" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-foreground">{t("TITLE")}</h2>
          <p className="text-xs text-muted-foreground">{t("DESCRIPTION")}</p>
        </div>
      </header>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:h-[calc(100dvh-16rem)] lg:min-h-128 lg:grid-cols-5">
        <div className="flex h-[70dvh] min-h-96 min-w-0 flex-col rounded-xl border border-border bg-card shadow-xs lg:col-span-3 lg:h-auto lg:min-h-0">
          <div
            ref={historyContainerRef}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
          >
            {history.map((item, index) => {
              const isAssistant = item.role === "assistant"
              return (
                <div
                  key={`${index}-${item.role}`}
                  className={`flex w-full min-w-0 shrink-0 flex-col gap-1 ${
                    isAssistant ? "items-start" : "items-end"
                  }`}
                >
                  <span className="px-1 text-[10px] font-medium text-muted-foreground">
                    {t(isAssistant ? "ASSISTANT_LABEL" : "USER_LABEL")}
                  </span>
                  <p
                    dir="auto"
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-line ${
                      isAssistant
                        ? "rounded-ss-xs bg-muted text-foreground"
                        : "rounded-se-xs bg-primary text-primary-foreground"
                    }`}
                  >
                    {item.content}
                  </p>
                </div>
              )
            })}
            {(isParsing || isApplying) && (
              <div className="flex shrink-0 items-center gap-2 self-start px-1 text-xs text-muted-foreground">
                <LoaderCircleIcon
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
                {t(isApplying ? "APPLYING" : "THINKING")}
              </div>
            )}
            {!isParsing && !isApplying && (
              <div className="shrink-0">{renderCategoryPicker()}</div>
            )}
          </div>

          <div className="shrink-0 space-y-2 border-t border-border/60 p-3">
            {(failedMessage ||
              awaitingNewCategoryName ||
              quickReplies.length > 0 ||
              starters.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {failedMessage && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={`${chipClassName} gap-1.5`}
                    disabled={isBusy}
                    onClick={handleRetry}
                  >
                    <RefreshCwIcon className="size-3" />
                    {t("RETRY")}
                  </Button>
                )}
                {awaitingNewCategoryName && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={chipClassName}
                    onClick={() => {
                      setNewCategoryParentId(undefined)
                      setPickerParentId(null)
                    }}
                  >
                    {t("BACK")}
                  </Button>
                )}
                {quickReplies.map((reply) => (
                  <Button
                    key={reply}
                    type="button"
                    variant="outline"
                    size="sm"
                    className={chipClassName}
                    disabled={isBusy}
                    onClick={() => handleSend(reply)}
                  >
                    {reply}
                  </Button>
                ))}
                {starters.map((starter) => (
                  <Button
                    key={starter}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-auto rounded-full px-3 py-1.5 text-start text-xs whitespace-normal"
                    disabled={isBusy}
                    // Examples fill the composer; they are never sent as facts.
                    onClick={() => {
                      setMessageText(starter)
                      composerRef.current?.focus()
                    }}
                  >
                    {starter}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              <Textarea
                ref={composerRef}
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault()
                    handleSend(messageText)
                  }
                }}
                placeholder={t(
                  awaitingNewCategoryName
                    ? "NEW_CATEGORY_PLACEHOLDER"
                    : "COMPOSER_PLACEHOLDER"
                )}
                aria-label={t("COMPOSER_PLACEHOLDER")}
                rows={1}
                maxLength={PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH}
                className="max-h-32 min-h-10 min-w-0 flex-1 resize-none text-base md:text-sm"
                disabled={disabled}
              />
              <Button
                type="button"
                size="icon"
                aria-label={t("SEND")}
                title={t("SEND")}
                disabled={isBusy || !messageText.trim()}
                onClick={() => handleSend(messageText)}
              >
                <SendHorizontalIcon
                  className={`size-4 ${isRtl ? "-scale-x-100" : ""}`}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col lg:col-span-2 [&>aside]:flex-1">
          <ProductDraftPreview
            draft={draft}
            categoryLabel={categoryLabel}
            brandLabel={brandLabel}
            canUndo={undoCount > 0}
            hasPendingChanges={hasPendingChanges}
            wasApplied={appliedDraft !== null}
            disabled={isBusy}
            onEditField={handleEditField}
            onApply={handleApply}
            onUndo={handleUndo}
            onReset={handleReset}
            onReview={onReview}
          />
        </div>
      </div>
    </section>
  )
}
