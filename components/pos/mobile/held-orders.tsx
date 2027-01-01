"use client"

import { Trash2 } from "lucide-react"
import { useFormatter, useLocale, useTranslations } from "next-intl"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"

import {
  cartActions,
  useMoney,
  usePricing,
  type HeldOrder,
} from "../shared/hooks"
import { orderTotal, resolveLines, type Product } from "../shared/logic"
import { MoneyValue } from "./money-value"

interface MobileHeldOrdersProps {
  open: boolean
  onClose: () => void
  held: HeldOrder[]
  products: Product[]
  disabled: boolean
  onResume: (id: string) => void
}

export function MobileHeldOrders({
  open,
  onClose,
  held,
  products,
  disabled,
  onResume,
}: MobileHeldOrdersProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const format = useFormatter()
  const money = useMoney()
  const resolvePrice = usePricing()

  return (
    <BottomSheet
      open={open && held.length > 0}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <BottomSheetContent dir={dir} aria-describedby={undefined}>
        <BottomSheetHeader className="pt-0">
          <BottomSheetTitle>{t("HELD_ORDERS")}</BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto px-2 pt-0">
          <ul className="space-y-1">
            {held.map((order) => (
              <li
                key={order.id}
                className="flex items-center gap-2 rounded-2xl bg-muted/25 px-2"
              >
                <Button
                  type="button"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => onResume(order.id)}
                  className="h-auto min-h-14 min-w-0 flex-1 shrink flex-wrap justify-between whitespace-normal gap-x-3 gap-y-1 px-2 py-2 text-start text-base font-normal"
                >
                  <span>
                    {t("RESUME_ORDER", {
                      time: format.dateTime(new Date(order.createdAt), {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })}
                  </span>
                  <MoneyValue
                    formatted={money(
                      orderTotal(
                        resolveLines(order.entries, products, resolvePrice)
                      )
                    )}
                    className="font-bold tabular-nums"
                  />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("DISCARD_HELD")}
                  onClick={() => cartActions.discard(order.id)}
                  className="size-10 rounded-full text-muted-foreground"
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}
