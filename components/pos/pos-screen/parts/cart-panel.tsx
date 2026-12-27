"use client"

import { useState } from "react"
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { useFormatter, useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

import { lineTotal, orderTotal, resolveLines } from "../lib/cart"
import { submitOrder } from "../lib/submit-order"
import type { CartLine, Product } from "../lib/types"
import { cartActions, type HeldOrder } from "../lib/use-cart-store"
import { useMoney } from "../lib/use-money"
import { usePricing } from "../lib/use-pricing"
import { useVariantLabel } from "./variant-picker"

interface CartPanelProps {
  lines: CartLine[]
  held: HeldOrder[]
  products: Product[]
}

const STEP =
  "grid size-10 place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"

export function CartPanel({ lines, held, products }: CartPanelProps) {
  const t = useTranslations("POS")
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
    try {
      const result = await submitOrder(
        lines.map(({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        }))
      )
      if (result.success) cartActions.clear()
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
        <section className="max-h-32 shrink-0 overflow-y-auto border-b px-4 py-2">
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
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto px-4">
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
                <div className="flex items-center rounded-full border">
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

      <footer className="shrink-0 space-y-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
            disabled={empty}
            onClick={() => {
              setConfirmClear(false)
              cartActions.hold()
            }}
          >
            {t("HOLD")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={empty}
            onBlur={() => setConfirmClear(false)}
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true)
              setConfirmClear(false)
              setFailed(false)
              cartActions.clear()
            }}
          >
            {confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")}
          </Button>
        </div>
        <Button
          type="button"
          disabled={empty || submitting || total === null}
          onClick={checkout}
          className="h-12 w-full rounded-xl text-base"
        >
          {submitting ? t("CHECKOUT_PENDING") : t("CHECKOUT")}
        </Button>
      </footer>
    </div>
  )
}
