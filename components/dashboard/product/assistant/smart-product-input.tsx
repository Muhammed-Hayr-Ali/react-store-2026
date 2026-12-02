/**
 * @file components/dashboard/product/assistant/smart-product-input.tsx
 * @role Chat card for creating and editing a product. The form is the source
 *       of truth: it is re-read before every action and pending chat changes are
 *       laid on top, so applying writes only what the conversation changed.
 *       Nothing is saved from here.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  ArrowUpIcon,
  CheckIcon,
  ClipboardListIcon,
  RefreshCwIcon,
  SparklesIcon,
  Trash2Icon,
  Undo2Icon,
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
  copyProductAssistantFields,
  diffProductAssistantDrafts,
  getProductAssistantReadiness,
  preserveUnchangedValues,
  type ProductAssistantMode,
  type ProductAssistantValueField,
} from "@/lib/actions/products/assistant/draft-helpers"
import {
  PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH,
  PRODUCT_ASSISTANT_REFERENCE_LIST_MAX,
  PRODUCT_ASSISTANT_VARIANTS_MAX,
} from "@/lib/actions/products/assistant/schemas"
import type { ProductAssistantDraft } from "@/lib/actions/products/types"

import {
  ProductDraftPreview,
  toPreviewFields,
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
  mode: ProductAssistantMode
  /** Reads the form as a draft. `lastKnown` is what was last read or applied. */
  getFormDraft: (
    lastKnown: ProductAssistantDraft | null
  ) => ProductAssistantDraft
  /** The product has more variants than the assistant can safely edit. */
  variantsLocked?: boolean
  categories: readonly ProductAssistantReferenceItem[]
  brands: readonly ProductAssistantReferenceItem[]
  onApply: (
    draft: ProductAssistantDraft,
    references: { category: Category | null; brand: BrandRecord | null },
    changedFields: ProductAssistantValueField[]
  ) => void
  /** Lets the page warn before losing changes that were not applied. */
  onPendingChange?: (hasPendingChanges: boolean) => void
  disabled?: boolean
}

type AssistantMessage = {
  role: "user" | "assistant"
  content: string
}

type FailedTurn = { message: string; displayed: string }

const HISTORY_LIMIT = 30
const UNDO_LIMIT = 20

/** Only the values one turn replaced, so undo keeps later manual edits. */
type UndoEntry = {
  before: ProductAssistantDraft
  fields: ProductAssistantValueField[]
}

function resolveAssistantText(
  raw: string,
  t: ReturnType<typeof useTranslations<"SmartProductEntry">>
): string {
  return raw
    .split("\n")
    .map((line) => {
      if (!line.startsWith("i18n:")) return line
      const rest = line.slice(5)
      const sepIndex = rest.indexOf(":")
      if (sepIndex === -1) {
        return t.has(rest as never) ? t(rest as never) : line
      }
      const key = rest.slice(0, sepIndex)
      const rawParams = rest.slice(sepIndex + 1)
      try {
        const params = JSON.parse(rawParams) as Record<string, string | number>
        return t.has(key as never) ? t(key as never, params as never) : line
      } catch {
        return t.has(key as never) ? t(key as never) : line
      }
    })
    .join("\n")
}

function normalizeReply(value: string, locale: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase(locale)
}

export function SmartProductInput({
  mode,
  getFormDraft,
  variantsLocked = false,
  categories,
  brands,
  onApply,
  onPendingChange,
  disabled = false,
}: SmartProductInputProps) {
  const locale = useLocale()
  const t = useTranslations("SmartProductEntry")
  const tErrors = useTranslations("ActionErrors")
  const assistantLocale: "ar" | "en" = locale.startsWith("ar") ? "ar" : "en"
  const isRtl = assistantLocale === "ar"

  const [session] = React.useState(() => {
    const form = getFormDraft(null)
    return {
      form,
      greeting:
        mode === "edit"
          ? t("WELCOME_EDIT", { name: form.name ?? "" })
          : t("WELCOME"),
    }
  })
  const [history, setHistory] = React.useState<AssistantMessage[]>(() => [
    { role: "assistant", content: session.greeting },
  ])
  /** Form snapshot, and the same snapshot with pending chat changes on top. */
  const [formDraft, setFormDraft] = React.useState(session.form)
  const [draft, setDraft] = React.useState(session.form)
  const [undoCount, setUndoCount] = React.useState(0)
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false)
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
  const [failedMessage, setFailedMessage] = React.useState<FailedTurn | null>(
    null
  )

  // Refs mirror state that async handlers must read without stale closures.
  const historyRef = React.useRef(history)
  const formDraftRef = React.useRef(formDraft)
  const draftRef = React.useRef(draft)
  const undoStackRef = React.useRef<UndoEntry[]>([])
  /** A picker choice and the reply to it are one step for undo. */
  const mergeNextUndoRef = React.useRef(false)
  const historyContainerRef = React.useRef<HTMLDivElement | null>(null)
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null)
  const mountedRef = React.useRef(false)
  const isBusyRef = React.useRef(false)

  const isBusy = disabled || isParsing || isApplying
  const awaitingNewCategoryName = newCategoryParentId !== undefined
  const pendingFields = diffProductAssistantDrafts(formDraft, draft)
  const hasPendingChanges = pendingFields.length > 0
  const readiness = getProductAssistantReadiness(draft)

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
  }, [history, isParsing, isApplying, pickerParentId])

  const appendMessage = React.useCallback((message: AssistantMessage) => {
    const next = [...historyRef.current, message].slice(-HISTORY_LIMIT)
    historyRef.current = next
    setHistory(next)
  }, [])

  const say = React.useCallback(
    (content: string) => appendMessage({ role: "assistant", content }),
    [appendMessage]
  )

  const commit = React.useCallback(
    (nextDraft: ProductAssistantDraft, nextForm = formDraftRef.current) => {
      formDraftRef.current = nextForm
      draftRef.current = nextDraft
      setFormDraft(nextForm)
      setDraft(nextDraft)
    },
    []
  )

  /** Re-reads the form and lays the still-pending chat changes over it. */
  const syncWithForm = React.useCallback(() => {
    const pending = diffProductAssistantDrafts(
      formDraftRef.current,
      draftRef.current
    )
    const form = getFormDraft(formDraftRef.current)
    const merged = copyProductAssistantFields(
      {
        ...form,
        assistant_reply: draftRef.current.assistant_reply,
        quick_replies: draftRef.current.quick_replies,
        declined_fields: draftRef.current.declined_fields,
        uncertain_fields: draftRef.current.uncertain_fields,
      },
      draftRef.current,
      pending
    )
    commit(merged, form)
  }, [commit, getFormDraft])

  /** Replaces the draft and remembers what it replaced. */
  const changeDraft = React.useCallback(
    (next: ProductAssistantDraft) => {
      const before = draftRef.current
      const fields = diffProductAssistantDrafts(before, next)
      if (fields.length > 0) {
        const stack = undoStackRef.current
        const last = stack.at(-1)
        if (mergeNextUndoRef.current && last) {
          mergeNextUndoRef.current = false
          undoStackRef.current = [
            ...stack.slice(0, -1),
            {
              before: last.before,
              fields: [...new Set([...last.fields, ...fields])],
            },
          ]
        } else {
          undoStackRef.current = [...stack, { before, fields }].slice(
            -UNDO_LIMIT
          )
        }
        setUndoCount(undoStackRef.current.length)
      }
      commit(next)
    },
    [commit]
  )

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
        .filter(
          (category) =>
            category.is_active !== false || category.id === draft.category_id
        )
        .sort(
          (a, b) =>
            Number(b.id === draft.category_id) -
            Number(a.id === draft.category_id)
        )
        .slice(0, PRODUCT_ASSISTANT_REFERENCE_LIST_MAX)
        .map((category) => ({
          id: category.id,
          name: categoryPath(category),
        })),
    [categories, categoryPath, draft.category_id]
  )

  const brandsForAi = React.useMemo(
    () =>
      brands
        .filter(
          (brand) => brand.is_active !== false || brand.id === draft.brand_id
        )
        .sort(
          (a, b) =>
            Number(b.id === draft.brand_id) - Number(a.id === draft.brand_id)
        )
        .slice(0, PRODUCT_ASSISTANT_REFERENCE_LIST_MAX)
        .map((brand) => ({ id: brand.id, name: displayName(brand) })),
    [brands, displayName, draft.brand_id]
  )

  const childCategories = React.useCallback(
    (parentId: string | null) =>
      categories.filter(
        (category) =>
          category.is_active !== false &&
          (parentId ? category.parent_id === parentId : !category.parent_id)
      ),
    [categories]
  )

  const applyDraft = React.useCallback(async () => {
    setIsApplying(true)
    try {
      syncWithForm()
      const target = draftRef.current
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
        // The form may have been edited while the records were created.
        syncWithForm()
      }

      const latest = draftRef.current
      const resolved: ProductAssistantDraft = {
        ...latest,
        category_id: references.category?.id ?? latest.category_id,
        brand_id: references.brand?.id ?? latest.brand_id,
        new_category_name: null,
        new_category_parent_id: null,
        new_brand_name: null,
      }
      const changed = diffProductAssistantDrafts(formDraftRef.current, resolved)
      if (changed.length === 0) {
        say(t("NOTHING_TO_APPLY"))
        return
      }
      onApply(resolved, references, changed)
      commit(resolved, resolved)
      // What was applied now lives in the form; undo must not reach back past it.
      undoStackRef.current = []
      setUndoCount(0)
      setIsPreviewOpen(false)
      say(t(mode === "edit" ? "APPLIED_EDIT" : "APPLIED"))
    } catch (error) {
      console.error("[SmartProductInput] Applying product draft failed", error)
      if (mountedRef.current) say(tErrors("UNEXPECTED_ERROR"))
    } finally {
      if (mountedRef.current) setIsApplying(false)
    }
  }, [assistantLocale, commit, mode, onApply, say, syncWithForm, t, tErrors])

  const restorePreviousDraft = React.useCallback(() => {
    const entry = undoStackRef.current.pop()
    setUndoCount(undoStackRef.current.length)
    if (!entry) {
      say(t("NOTHING_TO_UNDO"))
      return
    }
    commit(
      copyProductAssistantFields(draftRef.current, entry.before, entry.fields)
    )
    closeCategoryFlow()
    say(t("UNDO_APPLIED"))
  }, [closeCategoryFlow, commit, say, t])

  /** Sends one turn to the model. The user message must already be shown. */
  const requestAssistant = React.useCallback(
    async (
      message: string,
      previousHistory: AssistantMessage[],
      displayed: string = message
    ) => {
      setFailedMessage(null)
      setIsParsing(true)
      const fail = (content: string) => {
        say(content)
        setFailedMessage({ message, displayed })
      }

      try {
        syncWithForm()
        const base = draftRef.current
        const result = await parseProductAssistantDraft({
          mode,
          message,
          history: previousHistory.map((item) => ({
            role: item.role,
            content: item.content.slice(
              0,
              PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH
            ),
          })),
          currentDraft: base,
          locale: assistantLocale,
          categories: categoriesForAi,
          brands: brandsForAi,
          variantsLocked,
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

        const reply = result.data
        if (reply.intent === "undo") {
          restorePreviousDraft()
          return
        }

        const translatedReply = resolveAssistantText(reply.assistant_reply, t)
        const translatedQuickReplies = reply.quick_replies.map((item) =>
          resolveAssistantText(item, t)
        )
        const localizedReply: ProductAssistantDraft = {
          ...reply,
          assistant_reply: translatedReply,
          quick_replies: translatedQuickReplies,
        }

        if (localizedReply.intent === "reset") {
          // A saved product is never wiped: reset only drops pending changes.
          changeDraft(
            mode === "edit"
              ? formDraftRef.current
              : { ...localizedReply, intent: "ask" }
          )
          closeCategoryFlow()
          say(translatedReply)
          return
        }

        const next = preserveUnchangedValues(base, localizedReply)
        if (variantsLocked) next.variants = base.variants
        changeDraft(next)
        setPickerParentId(undefined)
        say(translatedReply)

        if (next.intent === "apply") await applyDraft()
      } catch (error) {
        console.error("[SmartProductInput] Assistant request failed", error)
        if (mountedRef.current) fail(tErrors("UNEXPECTED_ERROR"))
      } finally {
        mergeNextUndoRef.current = false
        if (mountedRef.current) setIsParsing(false)
      }
    },
    [
      applyDraft,
      assistantLocale,
      brandsForAi,
      categoriesForAi,
      changeDraft,
      closeCategoryFlow,
      mode,
      restorePreviousDraft,
      say,
      syncWithForm,
      variantsLocked,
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
        await requestAssistant(message, previousHistory, displayed)
      }),
    [appendMessage, requestAssistant, runExclusive]
  )

  const setCategory = (
    changes: Pick<
      ProductAssistantDraft,
      "category_id" | "new_category_name" | "new_category_parent_id"
    >
  ) => {
    syncWithForm()
    const depth = undoStackRef.current.length
    changeDraft({
      ...draftRef.current,
      ...changes,
      next_step: "continue",
    })
    mergeNextUndoRef.current = undoStackRef.current.length > depth
    closeCategoryFlow()
  }

  const chooseCategory = (
    category: ProductAssistantReferenceItem,
    isParentChoice = false
  ) => {
    if (isBusyRef.current || disabled) return
    if (!isParentChoice && childCategories(category.id).length > 0) {
      setCategory({
        category_id: category.id,
        new_category_name: null,
        new_category_parent_id: null,
      })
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
    const { message, displayed } = failedMessage
    void runExclusive(async () => {
      // The failed message and its error are the last two history entries.
      const previousHistory = historyRef.current.slice(0, -2)
      historyRef.current = previousHistory
      setHistory(previousHistory)
      appendMessage({ role: "user", content: displayed })
      await requestAssistant(message, previousHistory, displayed)
    })
  }

  const handleEditField = (field: DraftPreviewField) => {
    setIsPreviewOpen(false)
    if (field === "category") {
      setNewCategoryParentId(undefined)
      setPickerParentId(null)
      return
    }
    closeCategoryFlow()
    setMessageText(t(`EDIT_${field.toUpperCase()}`))
    composerRef.current?.focus()
  }

  const handleDiscardChanges = () => {
    if (isBusyRef.current) return
    syncWithForm()
    changeDraft(formDraftRef.current)
    closeCategoryFlow()
    setFailedMessage(null)
    say(t("DISCARDED"))
  }

  const handleUndo = () => {
    if (isBusyRef.current) return
    syncWithForm()
    restorePreviousDraft()
  }

  const handleApply = () => void runExclusive(applyDraft)

  const togglePreview = () => {
    if (!isPreviewOpen && !isBusyRef.current) syncWithForm()
    setIsPreviewOpen((open) => !open)
  }

  const categoryName = (source: ProductAssistantDraft) => {
    const category = categories.find((item) => item.id === source.category_id)
    if (category) return categoryPath(category)
    return source.new_category_name
      ? t("NEW_REFERENCE", { name: source.new_category_name })
      : null
  }
  const brandName = (source: ProductAssistantDraft) => {
    const brand = brands.find((item) => item.id === source.brand_id)
    if (brand) return displayName(brand)
    return source.new_brand_name
      ? t("NEW_REFERENCE", { name: source.new_brand_name })
      : null
  }

  const chipClassName =
    "h-8 rounded-full border-border bg-card px-3.5 text-xs font-medium shadow-xs hover:border-primary/50 hover:bg-primary/5"

  const renderAvatar = (className = "size-7") => (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ${className}`}
      aria-hidden="true"
    >
      <SparklesIcon className="size-3.5" />
    </span>
  )

  const renderCategoryPicker = () => {
    if (pickerParentId === undefined) return null
    const parent = categories.find((category) => category.id === pickerParentId)
    return (
      <div className="ms-9 space-y-2.5 rounded-2xl border border-border bg-card p-3 shadow-xs">
        <p className="text-xs font-semibold">
          {parent
            ? t("CATEGORY_CHILD_PROMPT", { name: displayName(parent) })
            : t("CATEGORY_ROOT_PROMPT")}
        </p>
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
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
              className="h-8 rounded-full px-3.5 text-xs"
              disabled={isBusy}
              onClick={() => chooseCategory(parent, true)}
            >
              {t("CATEGORY_USE_PARENT_OPTION", { name: displayName(parent) })}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-primary"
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
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() =>
              setPickerParentId(parent ? (parent.parent_id ?? null) : undefined)
            }
          >
            {t(parent ? "BACK" : "CLOSE")}
          </Button>
        </div>
      </div>
    )
  }

  const quickReplies =
    !failedMessage &&
    pickerParentId === undefined &&
    !awaitingNewCategoryName &&
    history.at(-1)?.role === "assistant" &&
    history.at(-1)?.content === draft.assistant_reply
      ? draft.quick_replies
      : []
  const starters =
    history.length === 1
      ? (mode === "edit"
          ? ["STARTER_EDIT_PRICE", "STARTER_EDIT_STOCK", "STARTER_EDIT_TEXT"]
          : ["STARTER_SIMPLE", "STARTER_VARIANTS"]
        ).map((key) => t(key))
      : []

  const changedLabels = toPreviewFields(pendingFields)
    .map((field) => t(`FIELD_${field.toUpperCase()}`))
    .join(assistantLocale === "ar" ? "، " : ", ")
  const status =
    mode === "edit"
      ? t("STATUS_EDIT")
      : readiness.ready
        ? t("PREVIEW_READY")
        : t("PREVIEW_MISSING_COUNT", { count: readiness.missing.length })

  return (
    <section
      className="flex h-136 max-h-[80dvh] min-h-96 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs"
      dir={isRtl ? "rtl" : "ltr"}
      aria-label={t("TITLE")}
    >
      <header className="shrink-0 border-b border-border/60 bg-linear-to-b from-primary/5 to-transparent">
        <div className="flex items-center gap-3 px-4 py-3">
          {renderAvatar("size-9")}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-card-foreground">
              {t(mode === "edit" ? "TITLE_EDIT" : "TITLE")}
            </h2>
            <p className="truncate text-xs text-muted-foreground">{status}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            onClick={handleUndo}
            disabled={isBusy || undoCount === 0}
            aria-label={t("UNDO")}
            title={t("UNDO")}
          >
            <Undo2Icon className="size-4 rtl:-scale-x-100" />
          </Button>
          <Button
            type="button"
            variant={isPreviewOpen ? "secondary" : "outline"}
            size="sm"
            className="h-8 gap-1.5 rounded-full px-3 text-xs"
            onClick={togglePreview}
            aria-expanded={isPreviewOpen}
          >
            <ClipboardListIcon className="size-3.5" />
            <span className="sr-only sm:not-sr-only">
              {t("PREVIEW_BUTTON")}
            </span>
          </Button>
        </div>
        {mode === "create" && (
          <div
            className="h-0.5 bg-muted"
            role="progressbar"
            aria-valuenow={readiness.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("PREVIEW_PROGRESS")}
          >
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${readiness.progress}%` }}
            />
          </div>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={historyContainerRef}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-muted/20 px-3 py-4 sm:px-4"
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {history.map((item, index) => {
            const isAssistant = item.role === "assistant"
            const startsGroup = history[index - 1]?.role !== item.role
            return (
              <div
                key={`${index}-${item.role}`}
                className={`flex w-full min-w-0 shrink-0 items-start gap-2 ${
                  isAssistant ? "justify-start" : "justify-end"
                } ${startsGroup ? "mt-3 first:mt-0" : "mt-1"}`}
              >
                {isAssistant &&
                  (startsGroup ? (
                    renderAvatar()
                  ) : (
                    <span className="w-7 shrink-0" />
                  ))}
                <p
                  dir="auto"
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-line ${
                    isAssistant
                      ? "rounded-ss-md border border-border/60 bg-card text-foreground shadow-xs"
                      : "rounded-se-md bg-primary text-primary-foreground"
                  }`}
                >
                  <span className="sr-only">
                    {t(isAssistant ? "ASSISTANT_LABEL" : "USER_LABEL")}:{" "}
                  </span>
                  {item.content}
                </p>
              </div>
            )
          })}

          {(isParsing || isApplying) && (
            <div className="mt-3 flex shrink-0 items-center gap-2">
              {renderAvatar()}
              <div className="flex items-center gap-1 rounded-2xl rounded-ss-md border border-border/60 bg-card px-3.5 py-3 shadow-xs">
                {["0ms", "150ms", "300ms"].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 motion-reduce:animate-none"
                    style={{ animationDelay: delay }}
                  />
                ))}
                <span className="sr-only">
                  {t(isApplying ? "APPLYING" : "THINKING")}
                </span>
              </div>
            </div>
          )}

          {!isParsing && !isApplying && (
            <div className="mt-2 shrink-0 space-y-2">
              {renderCategoryPicker()}
              {(failedMessage ||
                awaitingNewCategoryName ||
                quickReplies.length > 0 ||
                starters.length > 0) && (
                <div className="ms-9 flex flex-wrap gap-1.5">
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
                      variant="outline"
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
                      className={`${chipClassName} h-auto py-1.5 text-start whitespace-normal`}
                      disabled={isBusy}
                      // Examples fill the composer; never sent as facts.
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
            </div>
          )}
        </div>

        {isPreviewOpen && (
          <ProductDraftPreview
            draft={draft}
            formDraft={formDraft}
            categoryName={categoryName}
            brandName={brandName}
            disabled={isBusy}
            onEditField={handleEditField}
            onClose={() => setIsPreviewOpen(false)}
          />
        )}
      </div>

      {hasPendingChanges && (
        <div className="flex shrink-0 items-center gap-2 border-t border-primary/20 bg-primary/5 px-3 py-2">
          <button
            type="button"
            onClick={togglePreview}
            className="min-w-0 flex-1 cursor-pointer text-start"
          >
            <span className="block text-xs font-semibold text-foreground">
              {t("PENDING_TITLE", {
                count: toPreviewFields(pendingFields).length,
              })}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {changedLabels}
            </span>
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-destructive"
            onClick={handleDiscardChanges}
            disabled={isBusy}
            aria-label={t("DISCARD_PENDING")}
            title={t("DISCARD_PENDING")}
          >
            <Trash2Icon className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 rounded-full px-3.5 text-xs"
            onClick={handleApply}
            disabled={isBusy}
          >
            <CheckIcon className="size-3.5" />
            {t("APPLY")}
          </Button>
        </div>
      )}

      <div className="shrink-0 space-y-1 border-t border-border/60 p-3">
        {variantsLocked && (
          <p className="px-1 text-[11px] text-amber-600 dark:text-amber-500">
            {t("VARIANTS_LOCKED", { max: PRODUCT_ASSISTANT_VARIANTS_MAX })}
          </p>
        )}
        <div className="flex items-end gap-2 rounded-3xl border border-border bg-background py-1.5 ps-2 pe-1.5 transition-shadow focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/10">
          <Textarea
            ref={composerRef}
            value={messageText}
            onChange={(event) => setMessageText(event.target.value)}
            onFocus={() => setIsPreviewOpen(false)}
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
                : mode === "edit"
                  ? "COMPOSER_PLACEHOLDER_EDIT"
                  : "COMPOSER_PLACEHOLDER"
            )}
            aria-label={t("COMPOSER_PLACEHOLDER")}
            rows={1}
            dir={isRtl ? "rtl" : "ltr"}
            maxLength={PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH}
            className="field-sizing-content max-h-28 min-h-9 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-start text-base shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
            disabled={disabled}
          />

          <Button
            type="button"
            size="icon"
            className="size-9 shrink-0 rounded-full"
            aria-label={t("SEND")}
            title={t("SEND")}
            disabled={isBusy || !messageText.trim()}
            onClick={() => handleSend(messageText)}
          >
            <ArrowUpIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  )
}
