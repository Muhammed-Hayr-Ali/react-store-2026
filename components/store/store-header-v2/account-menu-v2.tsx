/**
 * @file components/store/store-header-v2/account-menu-v2.tsx
 * @role قائمة الحساب المدمجة للمستخدم المسجل في الهيدر التجريبي، تستخدم صورة المستخدم الدائرية كزر فتح مباشر وتضم بيانات المستخدم والملف الشخصي وطلباتي والمفضلة وتأكيد التسليم ولوحة التحكم (للمخولين) ومبدلات اللغة والعملة والمظهر.
 * @inputs None (reads user, permissions, locale, and store preferences from context/hooks).
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  CoinsIcon,
  HeartIcon,
  LanguagesIcon,
  LayoutDashboard,
  LogOutIcon,
  PackageCheckIcon,
  ShoppingBagIcon,
  SunMoonIcon,
  UserIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import { Can } from "@/components/shared/can"
import {
  useCurrencyPreference,
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
import { useIsMobile } from "@/hooks/use-mobile"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import {
  PREFERENCES_CONFIG,
  SUPPORTED_CURRENCIES,
} from "../store-header/store-header-config"

const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"])

function InlinePreferences({ isMobile = false }: { isMobile?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const {
    optimisticLocale,
    isPending: langPending,
    handleLanguageChange,
  } = useLanguagePreference()
  const {
    currentCurrency,
    isMounted: currMounted,
    isPending: currPending,
    handleCurrencyChange,
  } = useCurrencyPreference()
  const {
    theme,
    isMounted: themeMounted,
    isPending: themePending,
    handleThemeChange,
  } = useThemePreference()

  const activeCurrency = currMounted
    ? currentCurrency.code
    : SUPPORTED_CURRENCIES.SYP.code
  const activeTheme = themeMounted ? (theme ?? "system") : "system"

  const rowClass = cn(
    "flex items-center justify-between gap-2 px-1",
    isMobile ? "py-1.5" : "py-1"
  )
  const labelWrapClass = cn(
    "flex min-w-0 items-center gap-2 font-medium text-foreground",
    isMobile ? "text-sm" : "text-xs"
  )
  const trackClass = cn(
    "inline-flex w-fit shrink-0 items-center rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800/85",
    isMobile ? "h-8" : "h-7"
  )

  const getOptionClass = (selected: boolean) =>
    cn(
      "shrink-0 rounded-full font-medium transition-all duration-200",
      isMobile ? "h-7 px-2.5 text-xs" : "h-6 px-2 text-[10.5px]",
      selected
        ? "bg-white text-foreground shadow-2xs dark:bg-zinc-950"
        : "text-muted-foreground hover:text-foreground"
    )

  const currencies = SUPPORTED_CURRENCIES
    ? Object.values(SUPPORTED_CURRENCIES)
    : []

  return (
    <div className={cn("py-0.5", isMobile ? "space-y-1.5" : "space-y-1")}>
      {/* اللغة */}
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <LanguagesIcon
            className={cn(
              "shrink-0 text-muted-foreground",
              isMobile ? "size-4" : "size-3.5"
            )}
          />
          <span className="truncate">{t(PREFERENCES_CONFIG.language.name)}</span>
        </div>

        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.language.name)}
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

      {/* المظهر */}
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <SunMoonIcon
            className={cn(
              "shrink-0 text-muted-foreground",
              isMobile ? "size-4" : "size-3.5"
            )}
          />
          <span className="truncate">
            {t(PREFERENCES_CONFIG.appearance.name)}
          </span>
        </div>

        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.appearance.name)}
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
                className={cn(
                  "inline-flex items-center justify-center gap-1",
                  getOptionClass(selected)
                )}
              >
                <span>{t(key)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* العملة إن وجدت */}
      {currencies.length > 0 && (
        <div className={rowClass}>
          <div className={labelWrapClass}>
            <CoinsIcon
              className={cn(
                "shrink-0 text-muted-foreground",
                isMobile ? "size-4" : "size-3.5"
              )}
            />
            <span className="truncate">
              {t(PREFERENCES_CONFIG.currency.name)}
            </span>
          </div>

          <div
            role="group"
            aria-label={t(PREFERENCES_CONFIG.currency.name)}
            className={trackClass}
          >
            {currencies.map((curr) => {
              const selected = activeCurrency === curr.code
              return (
                <button
                  key={curr.code}
                  type="button"
                  disabled={currPending}
                  aria-pressed={selected}
                  onClick={() => handleCurrencyChange(curr.code)}
                  className={getOptionClass(selected)}
                >
                  {curr.symbol}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function AccountMenuV2() {
  const { user } = useUser()
  const locale = useLocale()
  const t = useTranslations("StoreHeader")
  const isMobile = useIsMobile()

  const [open, setOpen] = React.useState(false)

  if (!user) return null

  const baseLocale = locale.split("-")[0]?.toLowerCase() ?? ""
  const dir: "rtl" | "ltr" = RTL_LOCALES.has(baseLocale) ? "rtl" : "ltr"

  const itemClass = cn(
    "group flex w-full items-center rounded-xl text-start font-normal text-foreground transition-colors hover:bg-muted/60 hover:text-primary",
    isMobile
      ? "min-h-11 gap-3 px-3 py-2.5 text-sm font-medium"
      : "min-h-9 gap-2.5 px-2.5 py-1.5 text-xs"
  )

  const iconClass = cn(
    "text-muted-foreground transition-colors group-hover:text-primary",
    isMobile ? "size-4" : "size-3.5"
  )

  const menuBody = (
    <div className={cn(isMobile ? "space-y-1.5" : "space-y-1")}>
      <div className={cn(isMobile ? "px-3 py-2" : "px-2.5 py-1.5")}>
        <p
          className={cn(
            "truncate font-medium text-foreground",
            isMobile ? "text-sm" : "text-xs"
          )}
        >
          {user.name}
        </p>
        <p
          dir={dir}
          className={cn(
            "mt-0.5 truncate font-mono text-muted-foreground",
            isMobile ? "text-xs" : "text-[11px]"
          )}
        >
          <bdi>{user.role}</bdi>/<bdi>{user.username}</bdi>
        </p>
      </div>

      <div className="my-1 border-t border-border/60" />

      <Link
        href={APP_ROUTES.ACCOUNT}
        onClick={() => setOpen(false)}
        className={itemClass}
      >
        <UserIcon className={iconClass} />
        <span>{t("profile")}</span>
      </Link>

      <Link
        href={APP_ROUTES.ACCOUNT_SECTIONS.ORDERS}
        onClick={() => setOpen(false)}
        className={itemClass}
      >
        <ShoppingBagIcon className={iconClass} />
        <span>{t("orders")}</span>
      </Link>

      <Link
        href={APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS}
        onClick={() => setOpen(false)}
        className={itemClass}
      >
        <HeartIcon className={iconClass} />
        <span>{t("wishlist")}</span>
      </Link>

      <Can permission={[PERMISSIONS.UPDATE_ORDER, PERMISSIONS.MANAGE_ORDERS]}>
        <Link
          href="/delivery/confirm"
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <PackageCheckIcon className={iconClass} />
          <span>{t("deliveryConfirm")}</span>
        </Link>
      </Can>

      <Can permission={PERMISSIONS.VIEW_DASHBOARD}>
        <Link
          href={APP_ROUTES.DASHBOARD.OVERVIEW}
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <LayoutDashboard className={iconClass} />
          <span>{t("dashboard")}</span>
        </Link>
      </Can>

      <div className="my-1 border-t border-border/60" />

      <InlinePreferences isMobile={isMobile} />

      <div className="my-1 border-t border-border/60" />

      <LogoutAlertDialog onSuccess={() => setOpen(false)}>
        <button
          type="button"
          className={cn(
            "flex w-full items-center rounded-xl text-start font-medium text-destructive transition-colors hover:bg-destructive/10",
            isMobile
              ? "min-h-11 gap-3 px-3 py-2.5 text-sm"
              : "min-h-9 gap-2.5 px-2.5 py-1.5 text-xs"
          )}
        >
          <LogOutIcon className={isMobile ? "size-4" : "size-3.5"} />
          <span>{t("log_out")}</span>
        </button>
      </LogoutAlertDialog>
    </div>
  )

  const triggerButton = (
    <button
      type="button"
      aria-label={t("accountMenu")}
      title={user.name}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full p-0 transition-all duration-500 ease-in-out outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        open ? "ring-2 ring-primary/50" : "hover:ring-2 hover:ring-border"
      )}
    >
      <Avatar className="size-9">
        <AvatarImage
          src={user.avatar}
          alt={user.name}
          className="object-cover"
        />
        <AvatarFallback className="bg-muted text-xs font-medium text-foreground">
          {user.initials}
        </AvatarFallback>
      </Avatar>
    </button>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={setOpen}>
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>
        <BottomSheetContent dir={dir} ariaLabel={t("accountMenu")}>
          <BottomSheetHeader>
            <BottomSheetTitle className="text-base font-medium">
              {t("accountMenu")}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="px-3.5 py-3.5">{menuBody}</BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent
        dir={dir}
        align="end"
        sideOffset={8}
        className="w-64 rounded-2xl border-border/70 bg-background p-2.5 shadow-xl"
      >
        {menuBody}
      </PopoverContent>
    </Popover>
  )
}