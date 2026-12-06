/**
 * @file components/account/account-sidebar.tsx
 * @role Responsive sidebar navigation component for the store account section:
 *       collapsible card on mobile/tablet (1-col on mobile, 2-col grid on sm/md)
 *       and fixed vertical sidebar on desktop (lg+).
 * @inputs locale
 * @outputs Rendered JSX.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { LayoutGridIcon, LogOutIcon } from "lucide-react"

import { ACCOUNT_NAV_ITEMS } from "@/components/account/account-nav-config"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { cn } from "@/lib/utils"

interface AccountSidebarProps {
  locale: string
}

export function AccountSidebar({ locale }: AccountSidebarProps) {
  const t = useTranslations("Account")
  const pathname = usePathname()
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <aside
      aria-label={t("nav.manageAccount")}
      className={cn(
        "rounded-2xl border bg-card transition-all",
        "lg:rounded-none lg:border-0 lg:border-e lg:bg-transparent lg:ps-4"
      )}
    >
      {/* Mobile & Tablet Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="account-nav-list"
        className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-start lg:hidden"
      >
        <span className="text-sm font-medium text-foreground">
          {t("nav.manageAccount")}
        </span>
        <LayoutGridIcon
          className={cn(
            "size-5 shrink-0 text-foreground/80 transition-transform duration-200",
            isOpen && "text-primary"
          )}
        />
      </button>

      {/* Desktop Static Header */}
      <p className="mb-3 hidden px-3 text-xs font-medium text-muted-foreground lg:block">
        {t("nav.manageAccount")}
      </p>

      {/* Navigation Links + Logout */}
      <nav
        id="account-nav-list"
        className={cn(
          "grid-cols-1 gap-1.5 px-3 pb-3 sm:grid-cols-2",
          isOpen ? "grid" : "hidden",
          "lg:flex lg:flex-col lg:gap-1 lg:px-0 lg:pb-0 lg:pe-3"
        )}
      >
        {ACCOUNT_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const localizedHref = `/${locale}${item.href}`
          const isActive = item.exact
            ? pathname === localizedHref
            : pathname === localizedHref ||
              pathname.startsWith(`${localizedHref}/`)

          return (
            <Link
              key={item.key}
              href={localizedHref}
              onClick={() => setIsOpen(false)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-muted/70 font-medium text-primary"
                  : "text-foreground/80 hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <Icon className="size-4 shrink-0 stroke-[1.75]" />
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          )
        })}

        <LogoutAlertDialog>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-start text-sm text-foreground/80 transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <LogOutIcon className="size-4 shrink-0 stroke-[1.75]" />
            <span className="truncate">{t("nav.logout")}</span>
          </button>
        </LogoutAlertDialog>
      </nav>
    </aside>
  )
}