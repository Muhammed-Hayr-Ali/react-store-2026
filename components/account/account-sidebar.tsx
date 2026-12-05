/**
 * @file components/account/account-sidebar.tsx
 * @role Sidebar navigation component for the store account section with active route detection.
 * @inputs locale
 * @outputs Rendered JSX.
 */
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { LogOutIcon } from "lucide-react"

import { ACCOUNT_NAV_ITEMS } from "@/components/account/account-nav-config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { cn } from "@/lib/utils"

interface AccountSidebarProps {
  locale: string
}

export function AccountSidebar({ locale }: AccountSidebarProps) {
  const t = useTranslations("Account")
  const pathname = usePathname()

  return (
    <aside
      aria-label={t("nav.manageAccount")}
      className="rounded-2xl border bg-card p-4 shadow-2xs lg:border-0 lg:border-s lg:bg-transparent lg:p-0 lg:ps-6 lg:shadow-none"
    >
      <p className="mb-3 px-3 text-xs font-medium text-muted-foreground">
        {t("nav.manageAccount")}
      </p>

      <nav className="flex flex-col gap-1">
        {ACCOUNT_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const localizedHref = `/${locale}${item.href}`
          const isActive = item.exact
            ? pathname === localizedHref
            : pathname === localizedHref || pathname.startsWith(`${localizedHref}/`)

          return (
            <Link
              key={item.key}
              href={localizedHref}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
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

        <div className="my-1.5 border-t" />

        <Link
          href={`/${locale}${APP_ROUTES.AUTH.LOGIN}`}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground/80 transition-colors hover:bg-muted/50 hover:text-foreground"
        >
          <LogOutIcon className="size-4 shrink-0 stroke-[1.75]" />
          <span className="truncate">{t("nav.logout")}</span>
        </Link>
      </nav>
    </aside>
  )
}
