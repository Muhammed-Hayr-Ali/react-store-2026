/**
 * @file components/account/account-sidebar.tsx
 * @role Responsive sidebar navigation component for the store account section:
 *       full-width rounded-full static breadcrumb (text only) + circular
 *       BottomSheet trigger on mobile/tablet and sticky vertical sidebar on desktop (lg+).
 * @inputs locale
 * @outputs Rendered JSX.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { CheckIcon, LayoutGridIcon } from "lucide-react"

import { ACCOUNT_NAV_ITEMS } from "@/components/store/account/account-nav-config"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { cn } from "@/lib/utils"

interface AccountSidebarProps {
  locale: string
}

function normalizePath(path: string): string {
  const clean = path.split("?")[0].split("#")[0].replace(/\/+$/, "")
  return clean || "/"
}

function stripLocalePrefix(path: string, locale: string): string {
  const normalized = normalizePath(path)
  const localePrefix = `/${locale}`

  if (normalized === localePrefix) return "/"
  if (normalized.startsWith(`${localePrefix}/`)) {
    return normalizePath(normalized.slice(localePrefix.length))
  }
  return normalized
}

export function AccountSidebar({ locale }: AccountSidebarProps) {
  const t = useTranslations("Account")
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)

  const dir = locale === "ar" ? "rtl" : "ltr"
  const currentSectionPath = stripLocalePrefix(pathname, locale)
  const profilePath = normalizePath("/account")

  const itemsWithState = React.useMemo(() => {
    return ACCOUNT_NAV_ITEMS.map((item) => {
      const itemSectionPath = stripLocalePrefix(item.href, locale)
      const localizedHref = normalizePath(`/${locale}${itemSectionPath}`)
      const isExactMatch = Boolean(item.exact) || itemSectionPath === profilePath

      const isActive = isExactMatch
        ? currentSectionPath === itemSectionPath
        : currentSectionPath === itemSectionPath ||
          currentSectionPath.startsWith(`${itemSectionPath}/`)

      return { item, localizedHref, isActive }
    })
  }, [currentSectionPath, locale, profilePath])

  const activeEntry = itemsWithState.find((entry) => entry.isActive)

  return (
    <aside
      aria-label={t("nav.manageAccount")}
      className={cn(
        "min-w-0",
        "lg:sticky lg:top-26 lg:self-start lg:border-e lg:ps-4"
      )}
    >
      {/* Mobile & Tablet: Full-width Rounded Breadcrumb (Text Only) + Circular BottomSheet Trigger */}
      <div className="flex items-center gap-2 py-1 lg:hidden">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border bg-card px-3.5 py-2 text-xs text-muted-foreground"
        >
          <span className="shrink-0 font-medium">{t("nav.manageAccount")}</span>
          {activeEntry && (
            <>
              <span aria-hidden="true" className="text-muted-foreground/60">
                /
              </span>
              <span className="truncate font-semibold text-foreground">
                {t(activeEntry.item.labelKey)}
              </span>
            </>
          )}
        </nav>

        <BottomSheet open={open} onOpenChange={setOpen}>
          <BottomSheetTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              aria-label={t("nav.manageAccount")}
              className={cn(
                "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-card text-foreground transition-colors hover:bg-muted",
                open && "bg-muted"
              )}
            >
              <LayoutGridIcon className="size-4" />
            </button>
          </BottomSheetTrigger>

          <BottomSheetContent dir={dir} ariaLabel={t("nav.manageAccount")}>
            <BottomSheetHeader>
              <BottomSheetTitle>{t("nav.manageAccount")}</BottomSheetTitle>
            </BottomSheetHeader>

            <BottomSheetBody className="overflow-y-auto pb-4">
              <nav className="flex flex-col gap-1">
                {itemsWithState.map(({ item, localizedHref, isActive }) => {
                  const Icon = item.icon

                  return (
                    <Link
                      key={item.key}
                      href={localizedHref}
                      onClick={() => setOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-sm transition-colors",
                        isActive
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            isActive
                              ? "stroke-[2.2] text-foreground"
                              : "stroke-2"
                          )}
                        />
                        <span className="truncate">{t(item.labelKey)}</span>
                      </span>

                      {isActive && (
                        <CheckIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 text-foreground"
                        />
                      )}
                    </Link>
                  )
                })}
              </nav>
            </BottomSheetBody>
          </BottomSheetContent>
        </BottomSheet>
      </div>

      {/* Desktop: Sticky vertical sidebar */}
      <div className="hidden lg:block">
        <p className="mb-3 px-3 text-xs font-medium text-muted-foreground">
          {t("nav.manageAccount")}
        </p>

        <nav className="flex flex-col gap-1 pe-3">
          {itemsWithState.map(({ item, localizedHref, isActive }) => {
            const Icon = item.icon

            return (
              <Link
                key={item.key}
                href={localizedHref}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                  isActive
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    isActive ? "stroke-[2.2] text-foreground" : "stroke-2"
                  )}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}