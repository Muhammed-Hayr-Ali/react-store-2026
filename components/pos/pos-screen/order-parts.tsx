"use client"

/** The order side: variant picker and cart panel. */
import { useState } from "react"
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { useFormatter } from "next-intl"

import { Button } from "@/components/ui/button"

import {
  cartActions,
  useMoney,
  usePosTranslations,
  usePricing,
  type HeldOrder,
} from "./hooks"
import {
  lineKey,
  lineTotal,
  maxQuantity,
  orderTotal,
  resolveLines,
  submitOrder,
  type CartLine,
  type Product,
  type Variant,
} from "./logic"
import { PosModal } from "./ui"

/* ───── Variant picker ───── */

interface VariantPickerProps {
  product: Product | null
  lines: CartLine[]
  onPick: (product: Product, variant: Variant) => void
  onClose: () => void
}

/** Returns a readable label for a variant: attributes, then name, then index. */
export function useVariantLabel() {
  const t = usePosTranslations()
  return (product: Product, variant: Variant): string =>
    variant.attributes.join(" · ") ||
    variant.name ||
    t("OPTION_N", { number: product.variants.indexOf(variant) + 1 })
}

export function VariantPicker({
  product,
  lines,
  onPick,
  onClose,
}: VariantPickerProps) {
  const t = usePosTranslations()
  const money = useMoney()
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()

  return (
    <PosModal
      open={product !== null}
      onClose={onClose}
      title={product?.name ?? t("CHOOSE_OPTION")}
      variant="dialog"
    >
      <ul className="divide-y divide-border/60 overflow-y-auto">
        {product?.variants.map((variant) => {
          const quantity =
            lines.find((l) => l.key === lineKey(product.id, variant.id))
              ?.quantity ?? 0
          const limit = maxQuantity(product, variant)
          const full = limit !== null && quantity >= limit
          const { price } = resolvePrice(variant)
          return (
            <li key={variant.id}>
              <button
                type="button"
                disabled={full || price === null}
                onClick={() => onPick(product, variant)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start hover:bg-muted/50 focus-visible:bg-muted disabled:opacity-40"
              >
                <span className="min-w-0">
                  <bdi className="block truncate">
                    {variantLabel(product, variant)}
                  </bdi>
                  {quantity > 0 && (
                    <span className="block text-xs text-muted-foreground">
                      {t("IN_ORDER", { count: quantity })}
                    </span>
                  )}
                </span>
                <bdi className="shrink-0 font-semibold tabular-nums">
                  {money(price)}
                </bdi>
              </button>
            </li>
          )
        })}
      </ul>
    </PosModal>
  )
}

/* ───── Cart panel ───── */

interface CartPanelProps {
  lines: CartLine[]
  held: HeldOrder[]
  products: Product[]
}

const STEP =
  "grid size-10 place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"

export function CartPanel({ lines, held, products }: CartPanelProps) {
  const t = usePosTranslations()
  const format = useFormatter()
  const money = useMoney()
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()
  const [confirmClear, setConfirmClear] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)

  const empty = lines.length === 0
  const total = orderTotal(lines)

  const change = (line: CartLine, quantity: number) => {
    setFailed(false)
    cartActions.setQuantity(line.productId, line.variantId, quantity)
  }

  const checkout = async () => {
    setSubmitting(true)
    setFailed(false)
    const sold = cartActions.snapshot()
    try {
      const result = await submitOrder(
        lines.map(({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        }))
      )
      if (result.success) cartActions.completeOrder(sold)
      else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {held.length > 0 && (
        <section className="max-h-32 shrink-0 overflow-y-auto border-b border-border/70 bg-muted/20 px-4 py-2">
          <h3 className="text-xs text-muted-foreground">{t("HELD_ORDERS")}</h3>
          <ul>
            {held.map((order) => {
              const orderLines = resolveLines(
                order.entries,
                products,
                resolvePrice
              )
              return (
                <li key={order.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => cartActions.resume(order.id)}
                    className="flex min-h-10 flex-1 items-center justify-between gap-2 text-start text-sm hover:underline"
                  >
                    <span>
                      {t("RESUME_ORDER", {
                        time: format.dateTime(new Date(order.createdAt), {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      })}
                    </span>
                    <bdi className="font-semibold tabular-nums">
                      {money(orderTotal(orderLines))}
                    </bdi>
                  </button>
                  <button
                    type="button"
                    aria-label={t("DISCARD_HELD")}
                    onClick={() => cartActions.discard(order.id)}
                    className={STEP}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {empty ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 p-8 text-center">
          <ShoppingBag aria-hidden className="size-7 text-muted-foreground" />
          <p className="font-medium">{t("CART_EMPTY")}</p>
          <p className="text-sm text-muted-foreground">
            {t("CART_EMPTY_HINT")}
          </p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-border/60 overflow-y-auto px-4">
          {lines.map((line) => (
            <li key={line.key} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <bdi className="block">{line.product.name}</bdi>
                  {line.variant && (
                    <bdi className="block text-muted-foreground">
                      {variantLabel(line.product, line.variant)}
                    </bdi>
                  )}
                  <bdi className="block text-xs tabular-nums text-muted-foreground">
                    {money(line.unitPrice)}
                  </bdi>
                </div>
                <bdi className="shrink-0 text-sm font-semibold tabular-nums">
                  {money(lineTotal(line))}
                </bdi>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <div className="flex items-center rounded-full border border-border/70">
                  <button
                    type="button"
                    aria-label={t("DECREASE")}
                    onClick={() => change(line, line.quantity - 1)}
                    className={STEP}
                  >
                    <Minus aria-hidden className="size-4" />
                  </button>
                  <span
                    aria-label={t("QUANTITY")}
                    className="min-w-8 text-center text-sm tabular-nums"
                  >
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={t("INCREASE")}
                    disabled={
                      line.maxQuantity !== null &&
                      line.quantity >= line.maxQuantity
                    }
                    onClick={() => change(line, line.quantity + 1)}
                    className={STEP}
                  >
                    <Plus aria-hidden className="size-4" />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={t("REMOVE")}
                  onClick={() => change(line, 0)}
                  className={`${STEP} text-muted-foreground`}
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <footer className="shrink-0 space-y-3 border-t border-border/70 bg-muted/20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between text-lg">
          <span className="text-muted-foreground">{t("SUBTOTAL")}</span>
          <bdi className="font-semibold tabular-nums">{money(total)}</bdi>
        </div>
        {total === null && (
          <p role="alert" className="text-sm text-destructive">
            {t("PRICE_UNAVAILABLE")}
          </p>
        )}
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("CHECKOUT_FAILED")}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={empty || submitting}
            onClick={() => {
              setConfirmClear(false)
              cartActions.hold()
            }}
            className="rounded-full border-border/70 bg-background shadow-none"
          >
            {t("HOLD")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={empty || submitting}
            onBlur={() => setConfirmClear(false)}
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true)
              setConfirmClear(false)
              setFailed(false)
              cartActions.clear()
            }}
            className="rounded-full border-border/70 bg-background shadow-none"
          >
            {confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")}
          </Button>
        </div>
        <Button
          type="button"
          disabled={empty || submitting || total === null}
          onClick={checkout}
          className="h-12 w-full rounded-full bg-foreground text-base text-background shadow-none hover:bg-foreground/90"
        >
          {submitting ? t("CHECKOUT_PENDING") : t("CHECKOUT")}
        </Button>
      </footer>
    </div>
  )
}