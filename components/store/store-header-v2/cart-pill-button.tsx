/**
 * @file components/store/store-header-v2/cart-pill-button.tsx
 * @role زر سلة التسوق: دائري على الجوال مع شارة العدد في الزاوية العلوية المتجاوبة مع اتجاه اللغة، وكبسولي على سطح المكتب مع معاينة سريعة.
 * @inputs None (reads cart state from context).
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"

import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useIsMobile } from "@/hooks/use-mobile"
import type { CartDisplayItem } from "@/lib/actions/cart/types"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { CartIcon, XIcon } from "@/components/shared/icons"

const MAX_PREVIEW_ITEMS = 5
const SYP_SYMBOL_AR = "ل.س"
const SYP_SYMBOL_EN = "SYP"

function formatSypAmount(amount: number, locale: string): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(safe)
}

export function CartPillButton() {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const router = useRouter()
  const locale = useLocale()
  const tHeader = useTranslations("StoreHeader")
  const tCart = useTranslations("Cart")
  const { cart, totalItemsCount: count, removeItem, isPending } = useCart()

  const currencySymbol = locale.startsWith("ar") ? SYP_SYMBOL_AR : SYP_SYMBOL_EN

  const [open, setOpen] = React.useState(false)
  const isOnCartPage = pathname === APP_ROUTES.CART
  const items: CartDisplayItem[] = cart?.items ?? []
  const recentItems = items.slice(-MAX_PREVIEW_ITEMS)
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.quantity,
    0
  )

  const badgeLabel = count > 99 ? "99+" : count

  const trigger = (
    <button
      type="button"
      aria-label={tHeader("cart")}
      onClick={
        isOnCartPage || isMobile
          ? () => !isOnCartPage && router.push(APP_ROUTES.CART)
          : undefined
      }
      className="relative inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-full bg-primary p-0 text-xs font-medium text-primary-foreground shadow-xs transition-all outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-primary/60 sm:h-9 sm:w-auto sm:px-4"
    >
      <CartIcon
        aria-hidden="true"
        className="size-4.5 shrink-0 text-background"
      />
      <span className="hidden sm:inline">{tHeader("cart")}</span>

      {count > 0 && (
        <>
          {/* شارة الجوال: في الزاوية العلوية المتجاوبة مع اتجاه اللغة (RTL/LTR) */}
          <span className="absolute -inset-e-1 -top-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-background bg-foreground px-1 text-[10px] leading-none font-bold text-background tabular-nums sm:hidden">
            {badgeLabel}
          </span>

          {/* شارة سطح المكتب: داخل الزر الكبسولي */}
          <span className="hidden h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary-foreground px-1 text-[10px] leading-none font-bold text-primary tabular-nums sm:inline-flex">
            {badgeLabel}
          </span>
        </>
      )}
    </button>
  )

  if (isOnCartPage || isMobile) return trigger

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-88 rounded-2xl border-border/70 bg-background p-4 text-start shadow-xl"
      >
        <h3 className="text-sm font-medium text-foreground">
          {tCart("CART_TITLE")}
        </h3>

        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CartIcon className="size-8 text-muted-foreground/45" />
            <p className="text-xs text-muted-foreground">
              {tCart("EMPTY_CART")}
            </p>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {recentItems.map((item) => {
              const href = item.product_slug
                ? `/product/${item.product_slug}`
                : APP_ROUTES.HOME
              const unitPrice = Number(item.price) || 0
              return (
                <li key={item.id} className="flex items-center gap-3">
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    className="group size-14 shrink-0 overflow-hidden rounded-xl border border-border/50"
                  >
                    <Image
                      width={100}
                      height={100}
                      src={item.image_url ?? undefined}
                      alt={item.product_name}
                      className="object-contain transition-transform duration-200 group-hover:scale-105"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 text-xs">
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      className="line-clamp-2 leading-relaxed text-foreground hover:text-primary"
                    >
                      <bdi>{item.product_name}</bdi>
                    </Link>
                    {unitPrice > 0 && (
                      <p className="mt-0.5 text-muted-foreground tabular-nums">
                        <bdi>
                          {item.quantity} &times;{" "}
                          {formatSypAmount(unitPrice, locale)} {currencySymbol}
                        </bdi>
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isPending}
                    aria-label={tCart("REMOVE_ITEM")}
                    onClick={() => removeItem(item.id)}
                    className="shrink-0 rounded-full text-foreground/80 hover:text-destructive"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}

        {recentItems.length > 0 && (
          <div className="mt-3 flex flex-col gap-3 text-xs">
            <Separator />
            {subtotal > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="font-medium text-foreground tabular-nums">
                  {formatSypAmount(subtotal, locale)} {currencySymbol}
                </bdi>
              </div>
            )}
            <Button asChild className="h-9 w-full rounded-full font-medium">
              <Link href={APP_ROUTES.CART} onClick={() => setOpen(false)}>
                {tCart("VIEW_FULL_CART")}
              </Link>
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}