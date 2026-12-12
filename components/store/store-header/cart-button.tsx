"use client"

import * as React from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { useIsMobile } from "@/hooks/use-mobile"
import type { CartDisplayItem } from "@/lib/actions/cart/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { CartIcon, XIcon } from "@/components/shared/icons"

const MAX_PREVIEW_ITEMS = 5

function isCartOrCheckoutPage(pathname: string) {
  return pathname === APP_ROUTES.CART
}

interface CartButtonProps extends React.ComponentProps<"button"> {
  variant: "header" | "sticky"
}

interface ButtonTriggerProps extends CartButtonProps {
  open?: boolean
  showChevron?: boolean
}

const ButtonTrigger = ({
  variant,
  open = false,
  showChevron = false,
  className,
  ...props
}: ButtonTriggerProps) => {
  const t = useTranslations("StoreHeader")
  const isSticky = variant === "sticky"
  const { totalItemsCount: count } = useCart()

  return (
    <button
      type="button"
      aria-label="Shopping cart"
      className={cn(
        "group relative flex h-9 items-center justify-center gap-1.5 p-2",
        className
      )}
      {...props}
    >
      <CartIcon
        aria-hidden="true"
        className="size-5 text-foreground transition-colors duration-300 group-hover:text-primary"
      />
      {!isSticky && (
        <>
          <span className="hidden text-sm transition-colors duration-300 group-hover:text-primary lg:block">
            {t("cart")}
          </span>
          {showChevron && (
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "hidden size-3 text-muted-foreground transition-all duration-300 group-hover:text-primary lg:block",
                open && "rotate-180"
              )}
            />
          )}
        </>
      )}

      {count > 0 && (
        <Badge
          aria-hidden="true"
          className="absolute inset-s-4.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center p-0 text-[10px] leading-none font-normal"
        >
          {count > 99 ? "99+" : count}
        </Badge>
      )}
    </button>
  )
}

interface CartItemProps {
  item: CartDisplayItem
  closeMenu: () => void
}
const CartItem = ({ item, closeMenu }: CartItemProps) => {
  const { formatPrice } = useCurrency()
  const { removeItem, isPending } = useCart()
  const href = item.product_slug
    ? `/product/${item.product_slug}`
    : APP_ROUTES.HOME

  return (
    <li className="flex items-center gap-3">
      <Link
        href={href}
        onClick={closeMenu}
        className="group size-14 shrink-0 overflow-hidden rounded-xl"
      >
        <Image
          width={100}
          height={100}
          src={item.image_url ?? undefined}
          alt={item.product_name}
          className="object-contain transition-transform duration-200 ease-in-out group-hover:scale-105"
        />
      </Link>

      <div className="min-w-0 flex-1 text-start text-xs">
        <Link
          href={href}
          onClick={closeMenu}
          className="line-clamp-2 leading-relaxed text-foreground transition-colors hover:text-primary"
        >
          <bdi>{item.product_name}</bdi>
        </Link>

        {item.price > 0 && (
          <p className="mt-0.5 text-muted-foreground tabular-nums">
            <bdi>
              {item.quantity} &times; {formatPrice(item.price)}
            </bdi>
          </p>
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={isPending}
        aria-label="REMOVE ITEM"
        onClick={() => removeItem(item.id)}
        className="shrink-0 text-foreground/80 hover:text-destructive"
      >
        <XIcon aria-hidden="true" className="size-4" />
      </Button>
    </li>
  )
}

export default function CartButton({ variant }: CartButtonProps) {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const router = useRouter()
  const tCart = useTranslations("Cart")
  const { formatRawPrice, currencyName } = useCurrency()
  const { cart } = useCart()

  const [open, setOpen] = React.useState<boolean>(false)

  const isOnCartPage = isCartOrCheckoutPage(pathname)
  const items: CartDisplayItem[] = cart?.items ?? []
  const recentItems = items.slice(-MAX_PREVIEW_ITEMS)
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  const closeMenu = () => setOpen(false)

  if (isOnCartPage || isMobile) {
    return (
      <ButtonTrigger
        variant={variant}
        showChevron={false}
        onClick={() => !isOnCartPage && router.push(APP_ROUTES.CART)}
      />
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ButtonTrigger variant={variant} open={open} showChevron />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-88 rounded-lg border-border/60 bg-background p-4 text-start font-normal shadow-xl"
      >
        <h3 className="text-sm font-medium text-foreground">
          {tCart("CART_TITLE")}
        </h3>

        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CartIcon
              aria-hidden="true"
              className="size-8 text-muted-foreground/45"
            />
            <p className="text-xs text-muted-foreground">
              {tCart("EMPTY_CART")}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {recentItems.map((item) => (
              <CartItem key={item.id} item={item} closeMenu={closeMenu} />
            ))}
          </ul>
        )}

        {recentItems.length > 0 && (
          <div className="flex flex-col gap-3 text-xs">
            <Separator />

            {subtotal > 0 && (
              <div className="flex items-center justify-between py-2 text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="text-foreground">
                  {formatRawPrice(subtotal)} {currencyName}
                </bdi>
              </div>
            )}

            <Button asChild className="h-9 w-full font-normal">
              <Link href={APP_ROUTES.CART} onClick={closeMenu}>
                {tCart("VIEW_FULL_CART")}
              </Link>
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}