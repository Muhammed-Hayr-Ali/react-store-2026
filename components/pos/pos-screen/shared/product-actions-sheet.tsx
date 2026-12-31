"use client"

import { useState, useTransition } from "react"
import { Copy, Loader2, Pencil, Printer } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"
import { duplicateProduct } from "@/lib/actions/products/mutations/duplicate"

import { useMoney, usePricing } from "../shared/hooks"
import { resolveLines, type CartLine, type Product } from "../shared/logic"
import { useProductSummary } from "../shared/use-product-summary"
import { useVariantOptions } from "../shared/use-variant-options"
import { printLabel } from "../mobile/print-label"
 
const ACTION = "h-14 w-full justify-start gap-3 rounded-2xl px-4 text-base"

interface ProductActionsSheetProps {
  product: Product | null
  lines: CartLine[]
  onEdit: (product: Product) => void
  onDuplicated: (success: boolean) => void
  onClose: () => void
}

export function ProductActionsSheet({
  product,
  lines,
  onEdit,
  onDuplicated,
  onClose,
}: ProductActionsSheetProps) {
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"

  return (
    <BottomSheet
      open={product !== null}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <BottomSheetContent dir={dir} aria-describedby={undefined} className="z-70">
        <BottomSheetHeader className="pt-0">
          <BottomSheetTitle className="w-full truncate">
            {product?.name}
          </BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto px-3 pt-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {product && (
            <Actions
              key={product.id}
              product={product}
              lines={lines}
              onEdit={onEdit}
              onDuplicated={onDuplicated}
            />
          )}
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}

function Actions({
  product,
  lines,
  onEdit,
  onDuplicated,
}: {
  product: Product
  lines: CartLine[]
  onEdit: (product: Product) => void
  onDuplicated: (success: boolean) => void
}) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()
  const { cheapest } = useProductSummary(product)
  const variants = useVariantOptions(product, lines)
  const [printing, setPrinting] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [duplicating, startDuplicate] = useTransition()

  const duplicate = () => {
    startDuplicate(async () => {
      const result = await duplicateProduct(product.id).catch(() => null)
      onDuplicated(result?.success === true)
    })
  }

  // سعر المنتج الذي بلا خيارات، بنفس حساب السلة
  const [line] = resolveLines(
    [{ productId: product.id, variantId: null, quantity: 1 }],
    [product],
    resolvePrice
  )
  const basePrice = line?.unitPrice ?? null
  const hasVariants = variants.length > 0

  const print = async (
    name: string,
    price: number,
    compareAt: number | null,
    barcode: string | null
  ) => {
    setPrinting(true)
    try {
      await printLabel({
        name,
        price: String(price),
        compareAtPrice: compareAt === null ? null : String(compareAt),
        currency: "SYP",
        barcode,
      })
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        onClick={() => onEdit(product)}
        className={ACTION}
      >
        <Pencil aria-hidden className="size-5" />
        {t("PRODUCT_ACTIONS.EDIT")}
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={duplicate}
        disabled={duplicating}
        aria-busy={duplicating}
        className={ACTION}
      >
        {duplicating ? (
          <Loader2 aria-hidden className="size-5 animate-spin" />
        ) : (
          <Copy aria-hidden className="size-5" />
        )}
        {t("PRODUCT_ACTIONS.DUPLICATE")}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={printing || (!hasVariants && basePrice === null)}
        aria-expanded={hasVariants ? choosing : undefined}
        onClick={() => {
          if (hasVariants) setChoosing((value) => !value)
          else if (basePrice !== null) {
            void print(
              product.name,
              basePrice,
              cheapest.compareAt,
              product.barcode ?? null
            )
          }
        }}
        className={ACTION}
      >
        <Printer aria-hidden className="size-5" />
        {t("PRODUCT_ACTIONS.REPRINT")}
      </Button>
      {choosing &&
        variants.map(({ variant, label, price }) => (
          <Button
            key={variant.id}
            type="button"
            variant="ghost"
            disabled={printing || price === null}
            onClick={() => {
              if (price !== null) {
                void print(`${product.name} - ${label}`, price, null, null)
              }
            }}
            className="h-12 w-full justify-between gap-3 rounded-2xl px-4"
          >
            <bdi className="truncate">{label}</bdi>
            <bdi className="shrink-0 tabular-nums">{money(price)}</bdi>
          </Button>
        ))}
    </div>
  )
}
