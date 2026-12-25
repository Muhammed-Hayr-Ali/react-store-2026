"use client"

/**
 * @file components/store/store-header-v2/cart-pill-button.tsx
 * @role زر سلة التسوق الدائري مع شارة العدد ومعاينة سريعة (Popover) على سطح المكتب.
 */

import * as React from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"

import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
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
import { focusRing } from "@/components/store/store-header-v2/store-header-shared"
import { cn } from "@/lib/utils"
import { FALLBACK_IMAGE_SRC } from "@/lib/config/app_config"

const MAX_PREVIEW_ITEMS = 5

export function CartPillButton() {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const router = useRouter()
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const tHeader = useTranslations("StoreHeader")
  const tCart = useTranslations("Cart")
  const { cart, totalItemsCount: count, removeItem, isPending } = useCart()
  const { toSypPrice } = useCurrency()

  const [open, setOpen] = React.useState(false)

  const isOnCartPage = pathname === APP_ROUTES.CART
  const items = React.useMemo<CartDisplayItem[]>(
    () => cart?.items ?? [],
    [cart?.items]
  )
  const recentItems = items.slice(-MAX_PREVIEW_ITEMS)

  const subtotal = React.useMemo(
    () =>
      items.reduce((sum, item) => {
        const unitPriceSyp = toSypPrice({
          price: item.price,
          pricingCurrency: item.pricing_currency,
        })
        if (!Number.isFinite(unitPriceSyp)) return sum
        return sum + unitPriceSyp * item.quantity
      }, 0),
    [items, toSypPrice]
  )

  const hasValidSubtotal = Number.isFinite(subtotal)
  const badgeLabel = count > 99 ? "99+" : count

  const trigger = (
    <button
      type="button"
      aria-label={tHeader("cart")}
      onClick={
        isOnCartPage || isMobile
          ? () => {
              if (!isOnCartPage) router.push(APP_ROUTES.CART)
            }
          : undefined
      }
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary p-0 text-primary-foreground shadow-xs transition-transform hover:bg-primary/90 active:scale-95",
        focusRing
      )}
    >
      <CartIcon
        aria-hidden="true"
        className="size-4.5 shrink-0 text-background"
      />
      {count > 0 && (
        <span className="absolute -inset-e-1 -top-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-background bg-foreground px-1 text-[10px] leading-none font-bold text-background tabular-nums">
          {badgeLabel}
        </span>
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
        className="w-88 rounded-2xl border-border/70 bg-background/95 p-4 text-start shadow-xl backdrop-blur-md"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">
            {tCart("CART_TITLE")}
          </h3>
          {count > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </div>

        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-7 text-center">
            <CartIcon
              aria-hidden="true"
              className="size-8 text-muted-foreground/45"
            />
            <p className="text-xs text-muted-foreground">
              {tCart("EMPTY_CART")}
            </p>
          </div>
        ) : (
          <ul className="mt-3 flex max-h-72 flex-col gap-3 overflow-y-auto pe-0.5">
            {recentItems.map((item) => {
              const href = item.product_slug
                ? `/product/${item.product_slug}`
                : APP_ROUTES.HOME
              const unitPriceSyp = toSypPrice({
                price: item.price,
                pricingCurrency: item.pricing_currency,
              })
              const hasValidUnitPrice = Number.isFinite(unitPriceSyp)
              const imageSrc = item.image_url?.trim() || FALLBACK_IMAGE_SRC

              return (
                <li key={item.id} className="flex items-center gap-3">
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    className="group relative size-14 shrink-0 overflow-hidden rounded-[50%] border border-border/50 bg-muted/25 corner-squircle"
                  >
                    <Image
                      fill
                      sizes="56px"
                      src={imageSrc}
                      alt={item.product_name}
                      className="size-full object-cover object-center transition-transform duration-200 group-hover:scale-105 "
                      onError={(e) => {
                        if (e.currentTarget.src.endsWith(FALLBACK_IMAGE_SRC))
                          return
                        e.currentTarget.src = FALLBACK_IMAGE_SRC
                      }}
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
                    {hasValidUnitPrice && unitPriceSyp > 0 && (
                      <p className="mt-0.5 inline-flex items-baseline gap-1 text-muted-foreground tabular-nums">
                        <bdi>
                          {item.quantity} &times; {unitPriceSyp}
                        </bdi>
                        <span className="text-[10px]">{currencySymbol}</span>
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
                    className="shrink-0 rounded-full text-foreground/75 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <XIcon aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}

        {recentItems.length > 0 && (
          <div className="mt-3 flex flex-col gap-3 text-xs">
            <Separator />
            {hasValidSubtotal && subtotal > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <span className="inline-flex items-baseline gap-1 font-semibold text-foreground tabular-nums">
                  <bdi>{subtotal}</bdi>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {currencySymbol}
                  </span>
                </span>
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