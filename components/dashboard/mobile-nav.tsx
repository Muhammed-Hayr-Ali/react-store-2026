"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import {
  LayoutGrid,
  LogOut,
  PackageCheckIcon,
  StoreIcon,
  UserIcon,
  X,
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
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { useSidebar } from "@/components/ui/sidebar"
import { LogoutAlertDialog } from "../shared/logout-alert"
import { PREFERENCES_CONFIG } from "@/components/store/store-header/store-header-config"
import { SIDEBAR_SECTIONS } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

// Preferred bottom-bar destinations; missing permissions are backfilled.
const PRIMARY_KEYS = [
  "overview",
  "orders-management",
  "products-management",
  "users-management",
]

const TAB_CLASS =
  "flex min-w-0 flex-1 flex-col items-center gap-1 py-1.5 text-[11px] font-medium"

const TILE_CLASS =
  "flex min-h-22 flex-col items-center justify-center gap-2 rounded-2xl border bg-muted/40 p-2 text-center text-xs leading-snug font-medium transition-transform active:scale-95"

function MobilePreferencesSection() {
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
    "flex h-10 w-full items-center rounded-2xl border bg-muted/40 p-1"

  const getOptionClass = (selected: boolean) =>
    cn(
      "h-8 flex-1 rounded-xl px-2.5 text-xs font-medium transition-all duration-200",
      selected
        ? "bg-background text-foreground shadow-xs"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <section className="space-y-2">
      {/* اللغة */}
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

      {/* المظهر */}
      <div
        role="group"
        aria-label={tPrefs(PREFERENCES_CONFIG.appearance.name)}
        className={trackClass}
      >
        {PREFERENCES_CONFIG.appearance.options.map(
          ({ value, key, icon: Icon }) => {
            const selected = activeTheme === value
            return (
              <button
                key={value}
                type="button"
                disabled={themePending}
                aria-pressed={selected}
                onClick={() => handleThemeChange(value)}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5",
                  getOptionClass(selected)
                )}
              >
                {Icon && <Icon aria-hidden="true" className="size-3.5" />}
                <span>{tPrefs(key)}</span>
              </button>
            )
          }
        )}
      </div>
    </section>
  )
}

export function MobileNav() {
  const tHeader = useTranslations("StoreHeader")
  const t = useTranslations("DashboardSidebar")
  const dir = useLocale() === "ar" ? "rtl" : "ltr"
  const { user, permissions } = useUser()
  const { openMobile, setOpenMobile } = useSidebar()
  const { items, isActivePath } = useNavItems(permissions)
  const [confirmLogout, setConfirmLogout] = React.useState(false)

  if (!user) return null

  const canConfirmDelivery =
    permissions.includes(PERMISSIONS.UPDATE_ORDER) ||
    permissions.includes(PERMISSIONS.MANAGE_ORDERS)

  const links = items.filter((item) => !item.items)
  const tabs = [
    ...links.filter((item) => PRIMARY_KEYS.includes(item.key)),
    ...links.filter(
      (item) => !PRIMARY_KEYS.includes(item.key) && item.key !== "store"
    ),
  ].slice(0, 4)

  const moreActive = openMobile || !tabs.some((tab) => isActivePath(tab.url))

  const close = () => setOpenMobile(false)

  return (
    <>
      <nav
        dir={dir}
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-2xl border bg-background/90 p-1 shadow-lg backdrop-blur-md md:hidden"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = !openMobile && isActivePath(tab.url)

          return (
            <Link
              key={tab.key}
              href={tab.url}
              onClick={close}
              aria-current={active ? "page" : undefined}
              className={`${TAB_CLASS} ${active ? "text-primary" : "text-muted-foreground"}`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-primary text-primary-foreground" : ""}`}
              >
                <Icon className="size-4.5" />
              </span>
              <span className="max-w-full truncate">
                {t(tab.shortLabel ?? tab.label)}
              </span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          aria-expanded={openMobile}
          className={`${TAB_CLASS} ${moreActive ? "text-primary" : "text-muted-foreground"}`}
        >
          <span
            className={`flex h-7 w-12 items-center justify-center rounded-full ${moreActive ? "bg-primary text-primary-foreground" : ""}`}
          >
            <LayoutGrid className="size-4.5" />
          </span>
          <span>{t("MORE")}</span>
        </button>
      </nav>

      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          side="bottom"
          dir={dir}
          aria-describedby={undefined}
          className="max-h-[85svh] gap-0 rounded-t-3xl p-0 md:hidden [&>button]:hidden"
        >
          <SheetTitle className="sr-only">{t("MORE")}</SheetTitle>
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border" />

          <div className="flex shrink-0 items-center gap-3 border-b px-4 py-3">
            <Avatar className="size-11">
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback>{user.name?.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 text-start">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={t("CLOSE_SIDEBAR")}
              className="flex size-10 items-center justify-center rounded-full bg-muted"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {SIDEBAR_SECTIONS.map((section) => {
              // Sub-pages are shown as tiles too, so nothing needs expanding.
              const tiles = items
                .filter((item) => item.section === section)
                .flatMap((item) =>
                  item.items
                    ? item.items.map((sub) => ({ ...sub, icon: item.icon }))
                    : [item]
                )
              if (tiles.length === 0) return null

              return (
                <section key={section}>
                  <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
                    {t(`SECTION_${section}`)}
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {tiles.map((tile) => {
                      const Icon = tile.icon
                      const active = isActivePath(tile.url)

                      return (
                        <Link
                          key={tile.key}
                          href={tile.url}
                          onClick={close}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            TILE_CLASS,
                            active &&
                              "border-primary bg-primary text-primary-foreground"
                          )}
                        >
                          <Icon className="size-5" />
                          <span>{t(tile.label)}</span>
                        </Link>
                      )
                    })}
                  </div>
                </section>
              )
            })}

            {/* قسم الحساب والروابط السريعة بنفس شبكة البلاطات */}
            <section>
              <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
                {tHeader("accountMenu")}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <Link
                  href={APP_ROUTES.HOME}
                  onClick={close}
                  className={TILE_CLASS}
                >
                  <StoreIcon className="size-5" />
                  <span>{tHeader("store")}</span>
                </Link>

                <Link
                  href={APP_ROUTES.ACCOUNT}
                  onClick={close}
                  className={TILE_CLASS}
                >
                  <UserIcon className="size-5" />
                  <span>{tHeader("profile")}</span>
                </Link>

                {canConfirmDelivery && (
                  <Link
                    href="/delivery/confirm"
                    onClick={close}
                    className={TILE_CLASS}
                  >
                    <PackageCheckIcon className="size-5" />
                    <span>{tHeader("deliveryConfirm")}</span>
                  </Link>
                )}
              </div>
            </section>

            {/* مبدلات اللغة والمظهر بنفس حواف وخلفية البلاطات */}
            <MobilePreferencesSection />

            <button
              type="button"
              onClick={() => {
                close()
                setConfirmLogout(true)
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-destructive/10 text-sm font-semibold text-destructive"
            >
              <LogOut className="size-4" />
              {t("NAV_LOG_OUT")}
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <LogoutAlertDialog
        open={confirmLogout}
        onOpenChange={(open) => open === false && setConfirmLogout(false)}
      />
    </>
  )
}