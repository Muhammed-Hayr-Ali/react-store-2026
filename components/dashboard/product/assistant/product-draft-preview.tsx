
/**
 * @file components/dashboard/product/assistant/product-draft-preview.tsx
 * @role Read-only sheet shown over the product chat: pending changes as
 *       before → after, then every known product property. Tapping a row asks
 *       the parent to start an edit message.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { ClipboardListIcon, PencilIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  diffProductAssistantDrafts,
  getProductAssistantReadiness,
  getVariantLabel,
  isSameValue,
  type ProductAssistantValueField,
} from "@/lib/actions/products/assistant/draft-helpers"
import type {
  ProductAssistantDraft,
  ProductAssistantVariant,
} from "@/lib/actions/products/types"

export const DRAFT_PREVIEW_FIELDS = [
  "name",
  "pricing_currency",
  "price",
  "compare_at_price",
  "stock_quantity",
  "category",
  "brand",
  "image_url",
  "description",
  "sku",
  "barcode",
  "track_inventory",
  "low_stock_threshold",
  "expiration_date",
  "is_featured",
  "is_active",
  "variants",
  "slug",
  "meta_title",
  "meta_description",
] as const

export type DraftPreviewField = (typeof DRAFT_PREVIEW_FIELDS)[number]

/** Visible field that stands for a list of changed draft fields. */
export function toPreviewFields(
  changed: readonly ProductAssistantValueField[]
): DraftPreviewField[] {
  const names = new Set(
    changed.map((field) =>
      field === "category_id" ||
      field === "new_category_name" ||
      field === "new_category_parent_id"
        ? "category"
        : field === "brand_id" || field === "new_brand_name"
          ? "brand"
          : field
    )
  )
  return DRAFT_PREVIEW_FIELDS.filter((field) => names.has(field))
}

interface ProductDraftPreviewProps {
  draft: ProductAssistantDraft
  /** What the form currently holds. */
  formDraft: ProductAssistantDraft
  categoryName: (draft: ProductAssistantDraft) => string | null
  brandName: (draft: ProductAssistantDraft) => string | null
  disabled: boolean
  onEditField: (field: DraftPreviewField) => void
  onClose: () => void
}

export function ProductDraftPreview({
  draft,
  formDraft,
  categoryName,
  brandName,
  disabled,
  onEditField,
  onClose,
}: ProductDraftPreviewProps) {
  const t = useTranslations("SmartProductEntry")
  const closeRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    closeRef.current?.focus()
  }, [])

  const changed = toPreviewFields(diffProductAssistantDrafts(formDraft, draft))
  const missing = new Set<string>(getProductAssistantReadiness(draft).missing)
  const uncertain = new Set(
    draft.uncertain_fields.map((field) => field.replace(/_id$/, ""))
  )

  const valueOf = (
    source: ProductAssistantDraft,
    field: DraftPreviewField
  ): string | null => {
    if (field === "category") return categoryName(source)
    if (field === "brand") return brandName(source)
    if (field === "pricing_currency") {
      const currency = source.pricing_currency
      if (!currency) return null
      return t(currency === "USD" ? "CURRENCY_USD" : "CURRENCY_SYP")
    }
    if (field === "variants") {
      return source.variants?.length
        ? t("PREVIEW_VARIANTS", { count: source.variants.length })
        : null
    }
    const value = source[field]
    if (typeof value === "boolean") return t(value ? "YES" : "NO")
    return value === null || value === "" ? null : String(value)
  }

  const describeVariant = (
    variant: ProductAssistantVariant,
    source: ProductAssistantDraft
  ) => {
    const tracked =
      (variant.track_inventory ?? source.track_inventory) !== false
    const currency = variant.pricing_currency ?? source.pricing_currency
    const priceLabel = variant.price ?? source.price ?? t("VALUE_REQUIRED")
    return [
      `${t("FIELD_PRICE")}: ${priceLabel}${currency ? ` (${currency})` : ""}`,
      tracked
        ? t("VARIANT_STOCK", {
            stock: String(variant.stock_quantity ?? t("VALUE_REQUIRED")),
          })
        : t("VARIANT_UNTRACKED"),
      ...(variant.compare_at_price === null
        ? []
        : [`${t("FIELD_COMPARE_AT_PRICE")}: ${variant.compare_at_price}`]),
    ].join(" · ")
  }

  const renderVariants = () => {
    const rows = draft.variants ?? []
    const before = formDraft.variants ?? []
    const keys = new Set(rows.map((variant) => variant.key))
    const removed = before.filter((variant) => !keys.has(variant.key))
    if (!rows.length && !removed.length) return null

    return (
      <ul className="mt-1.5 space-y-1.5">
        {rows.map((variant, index) => {
          const old = before.find((item) => item.key === variant.key)
          const text = describeVariant(variant, draft)
          const oldText = old ? describeVariant(old, formDraft) : null
          const isEdited = Boolean(old) && !isSameValue(old, variant)
          return (
            <li
              key={variant.key ?? index}
              className="rounded-2xl bg-background px-3.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-medium text-foreground">
                  {getVariantLabel(variant) ||
                    t("VARIANT_FALLBACK", { number: index + 1 })}
                </span>
                {changed.includes("variants") && (!old || isEdited) && (
                  <span className="shrink-0 rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-medium text-primary">
                    {t(old ? "BADGE_EDITED" : "BADGE_NEW")}
                  </span>
                )}
              </div>
              {oldText !== null && oldText !== text && (
                <p className="text-[11px] text-muted-foreground line-through">
                  {oldText}
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">{text}</p>
            </li>
          )
        })}
        {removed.map((variant) => (
          <li
            key={`removed-${variant.key}`}
            className="flex items-center justify-between gap-2 rounded-2xl bg-destructive/12 px-3.5 py-2 text-xs text-destructive"
          >
            <span className="min-w-0 truncate line-through">
              {getVariantLabel(variant)}
            </span>
            <span className="shrink-0 text-[10px] font-medium">
              {t("BADGE_REMOVED")}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  const renderRow = (field: DraftPreviewField, isChange: boolean) => {
    const value = valueOf(draft, field)
    const before = valueOf(formDraft, field)
    return (
      <li key={field}>
        <button
          type="button"
          onClick={() => onEditField(field)}
          disabled={disabled}
          className="group flex w-full cursor-pointer items-start gap-3 rounded-2xl px-3 py-2 text-start transition-colors hover:bg-muted/60 disabled:cursor-default"
        >
          <span className="w-24 shrink-0 pt-px text-xs text-muted-foreground">
            {t(`FIELD_${field.toUpperCase()}`)}
          </span>
          <span className="min-w-0 flex-1 text-xs wrap-anywhere">
            {isChange && before !== null && before !== value && (
              <span
                className="block line-clamp-1 text-[11px] text-muted-foreground line-through"
                dir="auto"
              >
                {before}
              </span>
            )}
            <span className="line-clamp-3 font-medium text-foreground" dir="auto">
              {value ?? (
                <span className="font-normal text-muted-foreground">
                  {t(
                    isChange
                      ? "VALUE_REMOVED"
                      : missing.has(field)
                        ? "VALUE_REQUIRED"
                        : "VALUE_CHECK"
                  )}
                </span>
              )}
            </span>
            {uncertain.has(field) && (
              <span className="mt-0.5 block text-[11px] text-amber-600 dark:text-amber-400">
                {t("VALUE_CHECK")}
              </span>
            )}
          </span>
          <PencilIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground opacity-45 transition-opacity group-hover:opacity-100" />
        </button>
      </li>
    )
  }

  const others = DRAFT_PREVIEW_FIELDS.filter(
    (field) =>
      !changed.includes(field) &&
      (valueOf(draft, field) !== null ||
        missing.has(field) ||
        uncertain.has(field))
  )

  return (
    <div
      className="absolute inset-0 z-10 flex flex-col rounded-3xl bg-background"
      role="dialog"
      aria-modal="true"
      aria-label={t("PREVIEW_TITLE")}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose()
          return
        }
        if (event.key !== "Tab") return
        const focusable = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
          )
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }}
    >
      <div className="shrink-0 px-5 pt-4">
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <ClipboardListIcon className="size-4" />
            </span>
            <h3 className="truncate text-sm font-semibold text-foreground">
              {t("PREVIEW_TITLE")}
            </h3>
          </div>
          <Button
            ref={closeRef}
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 cursor-pointer rounded-full bg-muted/60 hover:bg-muted"
            onClick={onClose}
            aria-label={t("CLOSE_PREVIEW")}
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 [&>[data-slot=scroll-area-viewport]]:overscroll-contain [&>[data-slot=scroll-area-viewport]>div]:!block">
        <div className="space-y-3 px-5 py-3">
          {changed.length > 0 && (
            <section className="rounded-2xl bg-muted/40 p-2">
              <h4 className="px-2.5 py-1 text-[11px] font-semibold text-primary">
                {t("SECTION_CHANGES")}
              </h4>
              <ul className="space-y-0.5">
                {changed.map((field) => renderRow(field, true))}
              </ul>
              {changed.includes("variants") && renderVariants()}
            </section>
          )}
          {others.length > 0 && (
            <section className="rounded-2xl bg-muted/25 p-2">
              <h4 className="px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                {t("SECTION_DETAILS")}
              </h4>
              <ul className="space-y-0.5">
                {others.map((field) => renderRow(field, false))}
              </ul>
              {others.includes("variants") && renderVariants()}
            </section>
          )}
          {changed.length === 0 && others.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">
              {t("PREVIEW_EMPTY")}
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}