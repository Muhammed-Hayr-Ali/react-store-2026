"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import {
  ChevronLeft,
  ChevronRight,
  LanguagesIcon,
  LogOut,
  PackageCheckIcon,
  StoreIcon,
  SunMoonIcon,
  UserIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import {
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useSidebar } from "@/components/ui/sidebar"
import { LogoutAlertDialog } from "../shared/logout-alert"
import { PREFERENCES_CONFIG } from "@/components/store/store-header/store-header-config"
import {
  MobileMenu,
  MobileMenuBody,
  MobileMenuFooter,
  MobileMenuHeader,
} from "@/components/ui/mobile-menu"
import { SIDEBAR_SECTIONS } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

const ROW_LINK_CLASS =
  "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/60 active:bg-muted"

function MobilePreferencesCompact() {
  const tPrefs = useTranslations("Navigation.preferences")
  const {
    optimisticLocale,
    isPending: langPending,
    handleLanguageChange,
  } = useLanguagePreference()
  const {
    theme,
    isMounted: themeMounted,
    isPending: themePending,
    handleThemeChange,
  } = useThemePreference()

  const activeTheme = themeMounted ? (theme ?? "system") : "system"
  const trackClass =
    "inline-flex h-8 w-fit shrink-0 items-center rounded-full bg-muted p-0.5"

  const getOptionClass = (selected: boolean) =>
    cn(
      "h-7 shrink-0 rounded-full px-2.5 text-xs font-medium transition-colors",
      selected
        ? "bg-background text-foreground shadow-2xs"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <div className="space-y-1.5 rounded-2xl bg-muted/35 p-2.5">
      <div className="flex items-center justify-between gap-2 px-1 py-0.5">
        <div className="flex min-w-0 items-center gap-2.5 text-xs font-medium text-foreground">
          <LanguagesIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{tPrefs(PREFERENCES_CONFIG.language.name)}</span>
        </div>
        <div
          role="group"
          aria-label={tPrefs(PREFERENCES_CONFIG.language.name)}
          className={trackClass}
        >
          {PREFERENCES_CONFIG.language.options.map((opt) => {
            const selected = optimisticLocale === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                lang={opt.value}
                disabled={langPending}
                aria-pressed={selected}
                onClick={() => handleLanguageChange(opt.value)}
                className={getOptionClass(selected)}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 py-0.5">
        <div className="flex min-w-0 items-center gap-2.5 text-xs font-medium text-foreground">
          <SunMoonIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{tPrefs(PREFERENCES_CONFIG.appearance.name)}</span>
        </div>
        <div
          role="group"
          aria-label={tPrefs(PREFERENCES_CONFIG.appearance.name)}
          className={trackClass}
        >
          {PREFERENCES_CONFIG.appearance.options.map(({ value, key }) => {
            const selected = activeTheme === value
            return (
              <button
                key={value}
                type="button"
                disabled={themePending}
                aria-pressed={selected}
                onClick={() => handleThemeChange(value)}
                className={getOptionClass(selected)}
              >
                {tPrefs(key)}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function MobileNav() {
  const tHeader = useTranslations("StoreHeader")
  const t = useTranslations("DashboardSidebar")
  const isRtl = useLocale() === "ar"
  const dir = isRtl ? "rtl" : "ltr"
  const { user, permissions } = useUser()
  const { openMobile, setOpenMobile } = useSidebar()
  const { items, isActivePath } = useNavItems(permissions)
  const [confirmLogout, setConfirmLogout] = React.useState(false)

  if (!user) return null

  const canConfirmDelivery =
    permissions.includes(PERMISSIONS.UPDATE_ORDER) ||
    permissions.includes(PERMISSIONS.MANAGE_ORDERS)

  const close = () => setOpenMobile(false)
  const Chevron = isRtl ? ChevronLeft : ChevronRight

  return (
    <>
      <MobileMenu
        isOpen={openMobile}
        onOpenChange={setOpenMobile}
        className="top-14 md:hidden"
      >
        <MobileMenuHeader showCloseButton={false} className="pe-4">
          <Avatar className="size-10 shrink-0 after:border-0 after:content-none">
            <AvatarImage src={user.avatar} alt={user.name} />
            <AvatarFallback>{user.name?.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 text-start">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
        </MobileMenuHeader>

        <MobileMenuBody dir={dir} className="px-3.5">
          <div className="space-y-4">
            {SIDEBAR_SECTIONS.map((section) => {
              const rows = items
                .filter((item) => item.section === section)
                .flatMap((item) =>
                  item.items
                    ? item.items.map((sub) => ({ ...sub, icon: item.icon }))
                    : [item]
                )
              if (rows.length === 0) return null

              return (
                <section key={section} className="space-y-1">
                  <h3 className="px-3 text-[11px] font-semibold tracking-wide text-muted-foreground">
                    {t(`SECTION_${section}`)}
                  </h3>
                  <div className="space-y-0.5">
                    {rows.map((row) => {
                      const Icon = row.icon
                      const active = isActivePath(row.url)

                      return (
                        <Link
                          key={row.key}
                          href={row.url}
                          onClick={close}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            ROW_LINK_CLASS,
                            active &&
                              "bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary"
                          )}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">
                            {t(row.label)}
                          </span>
                          <Chevron className="size-4 shrink-0 text-muted-foreground/60" />
                        </Link>
                      )
                    })}
                  </div>
                </section>
              )
            })}

            <div className="border-t pt-3">
              <div className="space-y-0.5">
                <Link
                  href={APP_ROUTES.HOME}
                  onClick={close}
                  className={ROW_LINK_CLASS}
                >
                  <StoreIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">
                    {tHeader("store")}
                  </span>
                  <Chevron className="size-4 shrink-0 text-muted-foreground/60" />
                </Link>

                <Link
                  href={APP_ROUTES.ACCOUNT}
                  onClick={close}
                  className={ROW_LINK_CLASS}
                >
                  <UserIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">
                    {tHeader("profile")}
                  </span>
                  <Chevron className="size-4 shrink-0 text-muted-foreground/60" />
                </Link>

                {canConfirmDelivery && (
                  <Link
                    href="/delivery/confirm"
                    onClick={close}
                    className={ROW_LINK_CLASS}
                  >
                    <PackageCheckIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">
                      {tHeader("deliveryConfirm")}
                    </span>
                    <Chevron className="size-4 shrink-0 text-muted-foreground/60" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </MobileMenuBody>

        <MobileMenuFooter dir={dir} className="space-y-3">
          <MobilePreferencesCompact />

          <button
            type="button"
            onClick={() => {
              close()
              setConfirmLogout(true)
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-destructive/10 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/15"
          >
            <LogOut className="size-4" />
            {t("NAV_LOG_OUT")}
          </button>
        </MobileMenuFooter>
      </MobileMenu>

      <LogoutAlertDialog
        open={confirmLogout}
        onOpenChange={(open) => open === false && setConfirmLogout(false)}
      />
    </>
  )
}