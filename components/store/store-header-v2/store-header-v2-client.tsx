"use client"

/**
 * @file components/store/store-header-v2/store-header-v2-client.tsx
 * @role هيدر متجر متجاوب بكبسولة وسطى تتكيف مع التمرير واختصار البحث (⌘K / Ctrl+K).
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { Flame, LogInIcon, SearchIcon, UserPlusIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link, usePathname } from "@/i18n/navigation"
import { STORE_CONTAINER } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useUser } from "@/lib/context/user-context"
import { useCart } from "@/lib/context/cart-context"
import type { SimplifiedRootCategory } from "@/lib/actions/store/get-all-categories/types"
import { focusRing } from "@/components/store/store-header-v2/store-header-shared"
import { AccountMenuV2 } from "./account-menu-v2"
import { CartPillButton } from "./cart-pill-button"
import { StoreCategories } from "./store-categories"
import { StoreSearchOverlay } from "./store-search-overlay"
import { SiteLogoButton } from "./site-logo-button"

interface StoreHeaderV2ClientProps {
  categoriesWithSubcategories: SimplifiedRootCategory[]
}

const SCROLL_DISTANCE = 120

const pillLinkClass = cn(
  "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap text-foreground/85 transition-colors hover:bg-muted/60 hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground",
  focusRing
)

export function StoreHeaderV2Client({
  categoriesWithSubcategories,
}: StoreHeaderV2ClientProps) {
  const t = useTranslations("StoreHeader")
  const pathname = usePathname()
  const { user } = useUser()
  const { totalItemsCount } = useCart()

  const [searchOpen, setSearchOpen] = React.useState(false)
  const [scrollProgress, setScrollProgress] = React.useState(0)

  const isCurrent = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  React.useEffect(() => {
    let rafId = 0

    const updateScroll = () => {
      rafId = 0
      const linear = Math.min(1, Math.max(0, window.scrollY / SCROLL_DISTANCE))
      const eased = linear * linear * (3 - 2 * linear)
      setScrollProgress(eased)
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll)
    }

    updateScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const headerBorderPercent = Math.round(scrollProgress * 75)
  const pillBorderPercent = Math.round((1 - scrollProgress) * 80)
  const pillBorderStyle: React.CSSProperties = {
    borderColor: `color-mix(in oklab, var(--border) ${pillBorderPercent}%, transparent)`,
  }

  return (
    <>
      <header
        style={{
          borderBottomColor: `color-mix(in oklab, var(--border) ${headerBorderPercent}%, transparent)`,
        }}
        className="sticky top-0 z-50 w-full border-b border-transparent bg-background/95 backdrop-blur-md"
      >
        <div className={STORE_CONTAINER}>
          <div className="relative flex h-18 items-center justify-between gap-2 sm:gap-3">
            <SiteLogoButton />

            <div
              style={pillBorderStyle}
              className="absolute left-1/2 inline-flex h-8.5 -translate-x-1/2 items-center gap-0.5 rounded-full border border-transparent bg-muted/30 p-0.5 lg:hidden"
            >
              <StoreCategories
                compact
                categories={categoriesWithSubcategories}
                className="h-7.5 rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap text-foreground/85 hover:bg-muted/70 hover:text-foreground min-[380px]:text-xs"
              />
              <span aria-hidden="true" className="h-3.5 w-px bg-border/80" />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={t("search")}
                className={cn(
                  "inline-flex size-7.5 shrink-0 items-center justify-center rounded-full text-foreground/85 transition-colors hover:bg-muted/70 hover:text-foreground",
                  focusRing
                )}
              >
                <SearchIcon aria-hidden="true" className="size-3.5" />
              </button>
            </div>

            <nav
              aria-label={t("categories")}
              style={pillBorderStyle}
              className="absolute left-1/2 hidden h-10 -translate-x-1/2 items-center gap-0.5 rounded-full border border-transparent bg-muted/30 p-1 lg:inline-flex"
            >
              <StoreCategories
                categories={categoriesWithSubcategories}
                className="h-8 rounded-full px-3 text-xs font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground"
              />
              <Link
                href={APP_ROUTES.COLLECTIONS.NEWEST}
                aria-current={isCurrent(APP_ROUTES.COLLECTIONS.NEWEST) ? "page" : undefined}
                className={pillLinkClass}
              >
                {t("newest")}
              </Link>
              <Link
                href={APP_ROUTES.COLLECTIONS.FEATURED}
                aria-current={isCurrent(APP_ROUTES.COLLECTIONS.FEATURED) ? "page" : undefined}
                className={pillLinkClass}
              >
                {t("featured")}
              </Link>
              <Link
                href={APP_ROUTES.COLLECTIONS.OFFERS}
                aria-current={isCurrent(APP_ROUTES.COLLECTIONS.OFFERS) ? "page" : undefined}
                className={cn(
                  pillLinkClass,
                  "text-primary hover:text-primary aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
                )}
              >
                <Flame aria-hidden="true" className="size-3.5" />
                <span>{t("offers")}</span>
              </Link>
              <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border/80" />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={t("search")}
                title={`${t("search")} (⌘K)`}
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-full text-foreground/85 transition-colors hover:bg-muted/70 hover:text-foreground",
                  focusRing
                )}
              >
                <SearchIcon aria-hidden="true" className="size-4" />
              </button>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {user ? (
                <>
                  <AccountMenuV2 />
                  <CartPillButton />
                </>
              ) : (
                <>
                  {totalItemsCount > 0 && <CartPillButton />}
                  <Link
                    href={APP_ROUTES.AUTH.LOGIN}
                    aria-label={t("signIn")}
                    title={t("signIn")}
                    className={cn(
                      "inline-flex size-9 items-center justify-center gap-1.5 rounded-full text-xs font-medium whitespace-nowrap text-foreground/85 transition-colors hover:bg-muted/60 hover:text-foreground sm:w-auto sm:px-3",
                      focusRing
                    )}
                  >
                    <LogInIcon aria-hidden="true" className="size-4 sm:hidden" />
                    <span className="hidden sm:inline">{t("signIn")}</span>
                  </Link>
                  <Link
                    href={APP_ROUTES.AUTH.SIGNUP}
                    aria-label={t("signUp")}
                    title={t("signUp")}
                    className={cn(
                      "inline-flex size-9 items-center justify-center gap-1.5 rounded-full bg-primary text-xs font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto sm:px-4",
                      focusRing
                    )}
                  >
                    <UserPlusIcon aria-hidden="true" className="size-4 sm:hidden" />
                    <span className="hidden sm:inline">{t("signUp")}</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <StoreSearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}