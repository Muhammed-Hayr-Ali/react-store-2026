"use client"

import { useState } from "react"
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { useFormatter, useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  cartActions,
  useCheckout,
  useMoney,
  usePricing,
  type HeldOrder,
} from "../shared/hooks"
import {
  lineTotal,
  orderTotal,
  resolveLines,
  type CartLine,
  type Product,
} from "../shared/logic"
import { useVariantLabel } from "../shared/use-variant-label"

interface CartPanelProps {
  lines: CartLine[]
  held: HeldOrder[]
  products: Product[]
}

const STEP = "size-10 rounded-full"

export function CartPanel({ lines, held, products }: CartPanelProps) {
  const t = useTranslations("POS")
  const format = useFormatter()
  const money = useMoney()
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()
  const [confirmClear, setConfirmClear] = useState(false)
  const { submitting, failed, checkout, resetFailed } = useCheckout(lines)

  const empty = lines.length === 0
  const total = orderTotal(lines)

  const change = (line: CartLine, quantity: number) => {
    resetFailed()
    cartActions.setQuantity(line.productId, line.variantId, quantity)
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
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={submitting}
                    onClick={() => cartActions.resume(order.id)}
                    className="min-h-10 flex-1 justify-between px-2 text-start font-normal"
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
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("DISCARD_HELD")}
                    onClick={() => cartActions.discard(order.id)}
                    className={STEP}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {empty ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBag aria-hidden />
            </EmptyMedia>
            <EmptyTitle>{t("CART_EMPTY")}</EmptyTitle>
            <EmptyDescription>{t("CART_EMPTY_HINT")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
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
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("DECREASE")}
                    onClick={() => change(line, line.quantity - 1)}
                    className={STEP}
                  >
                    <Minus aria-hidden className="size-4" />
                  </Button>
                  <span
                    aria-label={t("QUANTITY")}
                    className="min-w-8 text-center text-sm tabular-nums"
                  >
                    {line.quantity}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("INCREASE")}
                    disabled={
                      line.maxQuantity !== null &&
                      line.quantity >= line.maxQuantity
                    }
                    onClick={() => change(line, line.quantity + 1)}
                    className={STEP}
                  >
                    <Plus aria-hidden className="size-4" />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("REMOVE")}
                  onClick={() => change(line, 0)}
                  className={`${STEP} text-muted-foreground`}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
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
          <Alert variant="destructive">
            <AlertDescription>{t("PRICE_UNAVAILABLE")}</AlertDescription>
          </Alert>
        )}
        {failed && (
          <Alert variant="destructive">
            <AlertDescription>{t("CHECKOUT_FAILED")}</AlertDescription>
          </Alert>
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
              resetFailed()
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
