"use client"

/**
 * @file components/store/product-details/details/product-variants.tsx
 * @description Apple-style minimalist variant selector with extreme simplicity and clean spacing.
 */

import { cn } from "@/lib/utils"
import { useTranslations } from "next-intl"

export interface VariantOption {
  id: string
  name: string
  values: Array<{
    id: string
    name: string
    isSelected: boolean
    isDisabled?: boolean
  }>
}

interface ProductVariantsProps {
  options: VariantOption[]
  onSelectOption: (optionId: string, valueId: string) => void
}

// أسماء CSS الشائعة فقط؛ أي قيمة أخرى تعرض كنص إلا إذا كانت لوناً معروفاً
const NAMED_COLORS = new Set(
  "black white red green blue yellow orange purple pink brown gray grey silver gold beige navy teal maroon olive cyan magenta ivory khaki violet indigo turquoise coral crimson lavender".split(
    " "
  )
)

const ARABIC_COLOR_MAP: Record<string, string> = {
  احمر: "red",
  أحمر: "red",
  ازرق: "blue",
  أزرق: "blue",
  اخضر: "green",
  أخضر: "green",
  اصفر: "yellow",
  أصفر: "yellow",
  اسود: "black",
  أسود: "black",
  ابيض: "white",
  أبيض: "white",
  برتقالي: "orange",
  وردي: "pink",
  بنفسجي: "purple",
  رمادي: "gray",
  بني: "brown",
  ذهبي: "gold",
  فضي: "silver",
}

function isHexColor(value: string): boolean {
  return /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value.trim())
}

function resolveCssColor(value: string): string | null {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()

  if (ARABIC_COLOR_MAP[lower]) {
    return ARABIC_COLOR_MAP[lower]
  }

  if (
    NAMED_COLORS.has(lower) ||
    isHexColor(lower) ||
    /^(rgb|hsl)a?\([\d\s.,%/]+\)$/.test(lower)
  ) {
    return trimmed
  }

  return null
}

function formatFallbackLabel(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.replace(/[_-]+/g, " ")
}

export function ProductVariants({
  options,
  onSelectOption,
}: ProductVariantsProps) {
  const t = useTranslations("product_attributes")

  const pro_att = (key: string, fallback?: string): string => {
    const normalized = key.trim().toLowerCase()
    const defaultLabel = fallback ?? formatFallbackLabel(key)

    if (!normalized) return defaultLabel

    if (t.has(normalized)) {
      return t(normalized as never)
    }

    return defaultLabel
  }

  if (options.length === 0) return null

  return (
    <div className="space-y-5">
      {options.map((option) => {
        const key = option.id.toLowerCase()
        const isColor =
          key.includes("color") ||
          key.includes("colors") ||
          key.includes("colour") ||
          key.includes("لون")

        return (
          <fieldset key={option.id} className="min-w-0">
            <legend className="mb-2.5 text-xs text-muted-foreground">
              <bdi className="font-medium tracking-wider">
                {pro_att(option.name)}
              </bdi>
            </legend>

            <div className="flex flex-wrap gap-2.5">
              {option.values.map((val) => {
                const swatchColor = isColor ? resolveCssColor(val.name) : null
                const isSwatch = Boolean(swatchColor)
                const accessibleLabel =
                  isSwatch && isHexColor(val.name)
                    ? `${option.name} (${val.name})`
                    : val.name

                return (
                  <button
                    key={val.id}
                    type="button"
                    onClick={() => onSelectOption(option.id, val.id)}
                    // الخيار المختار يبقى مفعّلاً حتى لو نفد
                    disabled={val.isDisabled && !val.isSelected}
                    aria-pressed={val.isSelected}
                    aria-label={accessibleLabel}
                    title={accessibleLabel}
                    className={cn(
                      "transition outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-35",
                      isSwatch
                        ? "size-9 rounded-full p-0.5 ring-offset-background"
                        : "h-10 min-w-12 rounded-full border px-4 text-sm",
                      isSwatch &&
                        (val.isSelected
                          ? "ring-2 ring-foreground ring-offset-2"
                          : "hover:scale-105"),
                      !isSwatch &&
                        (val.isSelected
                          ? "border-foreground bg-foreground font-medium text-background"
                          : "border-border bg-background text-foreground hover:border-foreground/50"),
                      !isSwatch && val.isDisabled && "line-through"
                    )}
                  >
                    {isSwatch ? (
                      <span
                        className="block size-full rounded-full border border-foreground/15"
                        style={{ backgroundColor: swatchColor ?? undefined }}
                      />
                    ) : (
                      val.name
                    )}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}