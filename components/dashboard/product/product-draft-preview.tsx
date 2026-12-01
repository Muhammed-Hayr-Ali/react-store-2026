/**
 * @file components/dashboard/product/product-draft-preview.tsx
 * @role Live, read-only preview of the product assistant draft: completion
 *       progress, every filled property, variants and the apply/undo/reset
 *       actions. Tapping a row asks the parent to start an edit message.
 * @inputs The current draft, resolved category/brand labels and UI state.
 * @outputs Presentational only; all changes go through callbacks.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  CheckCircle2Icon,
  CircleDashedIcon,
  ImageIcon,
  ImageOffIcon,
  PencilIcon,
  RotateCcwIcon,
  Undo2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  getProductAssistantReadiness,
  getVariantLabel,
  resolveProductPrice,
} from "@/lib/actions/products/product-assistant-draft"
import type { ProductAssistantDraft } from "@/lib/actions/products/types"

export type DraftPreviewField =
  | "name"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "track_inventory"
  | "low_stock_threshold"
  | "category"
  | "brand"
  | "image_url"
  | "description"
  | "sku"
  | "barcode"
  | "expiration_date"
  | "is_featured"
  | "is_active"
  | "variants"
  | "slug"
  | "meta_title"
  | "meta_description"

interface ProductDraftPreviewProps {
  draft: ProductAssistantDraft | null
  categoryLabel: string | null
  brandLabel: string | null
  canUndo: boolean
  /** The draft differs from what was last written to the form. */
  hasPendingChanges: boolean
  wasApplied: boolean
  disabled: boolean
  onEditField: (field: DraftPreviewField) => void
  onApply: () => void
  onUndo: () => void
  onReset: () => void
  onReview?: () => void
}

type PreviewRow = {
  field: DraftPreviewField
  value: string | null
  required?: boolean
  uncertain?: boolean
}

export function ProductDraftPreview({
  draft,
  categoryLabel,
  brandLabel,
  canUndo,
  hasPendingChanges,
  wasApplied,
  disabled,
  onEditField,
  onApply,
  onUndo,
  onReset,
  onReview,
}: ProductDraftPreviewProps) {
  const t = useTranslations("SmartProductEntry")
  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null
  )
  const readiness = getProductAssistantReadiness(draft)
  const variants = draft?.variants ?? []
  const uncertain = new Set(draft?.uncertain_fields ?? [])
  const price = resolveProductPrice(draft)

  const text = (value: number | string | null | undefined) =>
    value === null || value === undefined || value === ""
      ? null
      : String(value)
  const yesNo = (value: boolean | null | undefined) =>
    value === null || value === undefined ? null : t(value ? "YES" : "NO")

  const required = new Set<string>(readiness.required)
  const allRows: PreviewRow[] = [
    { field: "name", value: text(draft?.name) },
    { field: "price", value: text(price) },
    { field: "stock_quantity", value: text(draft?.stock_quantity) },
    { field: "category", value: categoryLabel },
    { field: "brand", value: brandLabel },
    { field: "image_url", value: text(draft?.image_url) },
    { field: "compare_at_price", value: text(draft?.compare_at_price) },
    { field: "description", value: text(draft?.description) },
    { field: "sku", value: text(draft?.sku) },
    { field: "barcode", value: text(draft?.barcode) },
    { field: "track_inventory", value: yesNo(draft?.track_inventory) },
    { field: "low_stock_threshold", value: text(draft?.low_stock_threshold) },
    { field: "expiration_date", value: text(draft?.expiration_date) },
    { field: "is_featured", value: yesNo(draft?.is_featured) },
    { field: "is_active", value: yesNo(draft?.is_active) },
    { field: "slug", value: text(draft?.slug) },
    { field: "meta_title", value: text(draft?.meta_title) },
    { field: "meta_description", value: text(draft?.meta_description) },
  ]
  // Required rows are always visible; optional rows appear once filled.
  const rows = allRows
    .map((row) => ({
      ...row,
      required: required.has(row.field),
      uncertain: uncertain.has(
        row.field === "category"
          ? "category_id"
          : row.field === "brand"
            ? "brand_id"
            : row.field
      ),
    }))
    .filter((row) => row.required || row.value !== null || row.uncertain)

  const imageUrl = draft?.image_url ?? null
  const imageFailed = Boolean(imageUrl) && failedImageUrl === imageUrl

  return (
    <aside
      className="flex min-h-0 min-w-0 flex-col rounded-xl border border-border bg-card shadow-xs"
      aria-label={t("PREVIEW_TITLE")}
    >
      <div className="space-y-3 border-b border-border/60 p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/30 text-muted-foreground">
            {imageUrl && !imageFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt=""
                className="size-full object-cover"
                onError={() => setFailedImageUrl(imageUrl)}
              />
            ) : imageFailed ? (
              <ImageOffIcon className="size-5 text-destructive" />
            ) : (
              <ImageIcon className="size-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-card-foreground">
              {draft?.name ?? t("PREVIEW_TITLE")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {readiness.ready
                ? t("PREVIEW_READY")
                : t("PREVIEW_MISSING_COUNT", {
                    count: readiness.missing.length,
                  })}
            </p>
            {imageFailed && (
              <p className="text-[11px] text-destructive">
                {t("PREVIEW_IMAGE_ERROR")}
              </p>
            )}
          </div>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={readiness.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("PREVIEW_PROGRESS")}
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${readiness.progress}%` }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2">
        <ul>
          {rows.map((row) => (
            <li key={row.field}>
              <button
                type="button"
                onClick={() => onEditField(row.field)}
                disabled={disabled}
                className="group flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-muted/60 disabled:cursor-default"
              >
                {row.value !== null && !row.uncertain ? (
                  <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                ) : (
                  <CircleDashedIcon
                    className={`mt-0.5 size-3.5 shrink-0 ${row.uncertain ? "text-amber-600" : "text-muted-foreground"}`}
                  />
                )}
                <span className="w-24 shrink-0 text-xs text-muted-foreground">
                  {t(`FIELD_${row.field.toUpperCase()}`)}
                </span>
                <span
                  className="line-clamp-2 min-w-0 flex-1 text-xs font-medium wrap-anywhere text-foreground"
                  dir="auto"
                >
                  {row.value ?? (
                    <span className="font-normal text-muted-foreground">
                      {t(row.required ? "VALUE_REQUIRED" : "VALUE_CHECK")}
                    </span>
                  )}
                </span>
                <PencilIcon className="mt-0.5 size-3 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </button>
            </li>
          ))}
        </ul>

        {variants.length > 0 && (
          <div className="space-y-1.5 px-2 pb-2">
            <button
              type="button"
              onClick={() => onEditField("variants")}
              disabled={disabled}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-foreground"
            >
              {t("PREVIEW_VARIANTS", { count: variants.length })}
              <PencilIcon className="size-3 text-muted-foreground" />
            </button>
            {variants.map((variant, index) => {
              const variantPrice = variant.price ?? draft?.price ?? null
              const tracked =
                (variant.track_inventory ?? draft?.track_inventory) !== false
              return (
                <div
                  key={variant.key ?? index}
                  className="rounded-lg border border-border bg-muted/15 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-medium">
                      {getVariantLabel(variant) ||
                        t("VARIANT_FALLBACK", { number: index + 1 })}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {variantPrice ?? t("VALUE_REQUIRED")}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {tracked
                      ? t("VARIANT_STOCK", {
                          stock:
                            variant.stock_quantity === null
                              ? t("VALUE_REQUIRED")
                              : String(variant.stock_quantity),
                        })
                      : t("VARIANT_UNTRACKED")}
                    {variant.compare_at_price !== null &&
                      ` · ${t("FIELD_COMPARE_AT_PRICE")}: ${variant.compare_at_price}`}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-border/60 p-3">
        <Button
          type="button"
          className="w-full text-xs"
          onClick={onApply}
          disabled={disabled || !draft || !hasPendingChanges}
        >
          {t(
            wasApplied && !hasPendingChanges
              ? "APPLIED_STATE"
              : readiness.ready
                ? "APPLY"
                : "APPLY_PARTIAL"
          )}
        </Button>
        {wasApplied && !hasPendingChanges && onReview && (
          <Button
            type="button"
            variant="outline"
            className="w-full text-xs"
            onClick={onReview}
          >
            {t("REVIEW_FORM")}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={onUndo}
            disabled={disabled || !canUndo}
          >
            <Undo2Icon className="size-3.5 rtl:-scale-x-100" />
            {t("UNDO")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={onReset}
            disabled={disabled || !draft}
          >
            <RotateCcwIcon className="size-3.5" />
            {t("RESET")}
          </Button>
        </div>
      </div>
    </aside>
  )
}
