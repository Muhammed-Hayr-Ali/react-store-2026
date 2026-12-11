"use client"

import { FavoriteIcon } from "@/components/shared/icons"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { cn } from "cn"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

interface WishlistsButtonProps extends React.ComponentProps<"button"> {
  variant: "header" | "sticky"
}

function isWishlistsPage(pathname: string) {
  return pathname === APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS
}

export default function WishlistsButton({
  variant,
  className,
  ...props
}: WishlistsButtonProps) {
  const t = useTranslations("StoreHeader")
  const isSticky = variant === "sticky"
  const pathname = usePathname()
  const router = useRouter()

  return (
    <button
      type="button"
      aria-label="Wishlist"
      className={cn(
        "group flex h-9 items-center justify-center p-2 lg:space-x-1",
        "hidden sm:flex",
        className
      )}
      {...props}
      onClick={() =>
        !isWishlistsPage(pathname) &&
        router.push(APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS)
      }
    >
      <FavoriteIcon
        aria-hidden="true"
        className="size-5 text-foreground transition-colors duration-300 group-hover:text-primary"
      />
      {!isSticky && (
        <span className="hidden text-sm transition-colors duration-300 group-hover:text-primary lg:block">
          {t("wishlist")}
        </span>
      )}
    </button>
  )
}

export function WishlistsLink({
  variant,
  className,
}: WishlistsButtonProps) {
  const t = useTranslations("StoreHeader")
  const isSticky = variant === "sticky"
  const pathname = usePathname()
  return (
    <Link
      href={
        !isWishlistsPage(pathname) ? APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS : "#"
      }
      aria-label="Wishlist"
      className={cn(
        "group flex h-9 items-center justify-center p-2 lg:space-x-1",
        "hidden sm:flex",
        className
      )}
    >
      <FavoriteIcon
        aria-hidden="true"
        className="size-5 text-foreground transition-colors duration-300 group-hover:text-primary"
      />
      {!isSticky && (
        <span className="hidden text-sm transition-colors duration-300 group-hover:text-primary lg:block">
          {t("wishlist")}
        </span>
      )}
    </Link>
  )
}
