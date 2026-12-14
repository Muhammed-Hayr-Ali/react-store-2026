/**
 * @file components/store/store-header-v2/account-menu-v2.tsx
 * @role قائمة الحساب المدمجة للمستخدم المسجل في الهيدر التجريبي، تستخدم صورة المستخدم الدائرية كزر فتح مباشر وتضم بيانات المستخدم والملف الشخصي والمفضلة ولوحة التحكم ومبدلات اللغة والعملة والمظهر.
 * @inputs None (reads user, locale, and store preferences from context/hooks).
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  HeartIcon,
  LayoutDashboard,
  LogOutIcon,
  UserIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useUser } from "@/lib/context/user-context"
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

function InlinePreferences() {
  const t = useTranslations("Navigation.preferences")
  const { optimisticLocale, isPending: langPending, handleLanguageChange } =
    useLanguagePreference()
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

  return (
    <div className="space-y-2 pt-1">
      {/* اللغة والعملة */}
      <div className="grid grid-cols-2 gap-1.5">
        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.language.name)}
          className="inline-flex h-8 items-center rounded-full bg-muted/60 p-0.5"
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
                className={cn(
                  "h-7 flex-1 rounded-full px-2 text-[11px] font-medium transition-all",
                  selected
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.currency.name)}
          className="inline-flex h-8 items-center rounded-full bg-muted/60 p-0.5"
        >
          {Object.values(SUPPORTED_CURRENCIES).map((curr) => {
            const selected = activeCurrency === curr.code
            return (
              <button
                key={curr.code}
                type="button"
                disabled={currPending}
                aria-pressed={selected}
                onClick={() => handleCurrencyChange(curr.code)}
                className={cn(
                  "h-7 flex-1 rounded-full px-2 text-[11px] font-medium transition-all",
                  selected
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {curr.symbol}
              </button>
            )
          })}
        </div>
      </div>

      {/* المظهر */}
      <div
        role="group"
        aria-label={t(PREFERENCES_CONFIG.appearance.name)}
        className="flex h-8 w-full items-center rounded-full bg-muted/60 p-0.5"
      >
        {PREFERENCES_CONFIG.appearance.options.map(({ value, key, icon: Icon }) => {
          const selected = activeTheme === value
          return (
            <button
              key={value}
              type="button"
              disabled={themePending}
              aria-pressed={selected}
              onClick={() => handleThemeChange(value)}
              className={cn(
                "inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-full px-2 text-[11px] font-medium transition-all",
                selected
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {Icon && <Icon aria-hidden="true" className="size-3" />}
              <span>{t(key)}</span>
            </button>
          )
        })}
      </div>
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

  const itemClass =
    "group flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-start text-xs font-normal text-foreground transition-colors hover:bg-muted/60 hover:text-primary"

  const menuBody = (
    <div className="space-y-1">
      <div className="px-2.5 py-1.5">
        <p className="truncate text-xs font-medium text-foreground">
          {user.name}
        </p>
        <p
          dir={dir}
          className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground"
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
        <UserIcon className="size-3.5 text-muted-foreground group-hover:text-primary" />
        <span>{t("profile")}</span>
      </Link>

      <Link
        href={APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS}
        onClick={() => setOpen(false)}
        className={itemClass}
      >
        <HeartIcon className="size-3.5 text-muted-foreground group-hover:text-primary" />
        <span>{t("wishlist")}</span>
      </Link>

      {user.role === "admin" && (
        <Link
          href={APP_ROUTES.DASHBOARD.OVERVIEW}
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <LayoutDashboard className="size-3.5 text-muted-foreground group-hover:text-primary" />
          <span>{t("dashboard")}</span>
        </Link>
      )}

      <div className="my-1 border-t border-border/60" />

      <LogoutAlertDialog onSuccess={() => setOpen(false)}>
        <button
          type="button"
          className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-start text-xs text-destructive transition-colors hover:bg-destructive/10"
        >
          <LogOutIcon className="size-3.5" />
          <span>{t("log_out")}</span>
        </button>
      </LogoutAlertDialog>

      <div className="my-1.5 border-t border-border/60" />
      <InlinePreferences />
    </div>
  )

  const triggerButton = (
    <button
      type="button"
      aria-label={t("accountMenu")}
      title={user.name}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full p-0 transition-all outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        open
          ? "ring-2 ring-primary/50"
          : "hover:ring-2 hover:ring-border",
          "transition-all ease-in-out duration-500"
      )}
    >
      <Avatar className="size-9">
        <AvatarImage src={user.avatar} alt={user.name} className="object-cover" />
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
          <BottomSheetBody className="px-3 py-3">{menuBody}</BottomSheetBody>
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
        className="w-64 rounded-2xl border-border/70 bg-background p-2.5 shadow-xl "
      >
        {menuBody}
      </PopoverContent>
    </Popover>
  )
}