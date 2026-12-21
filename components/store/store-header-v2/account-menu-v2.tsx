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
  ChevronLeftIcon,
  // CoinsIcon,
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
  // useCurrencyPreference,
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
  // SUPPORTED_CURRENCIES,
} from "../store-header/store-header-config"

const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"])

function InlinePreferences({ isMobile = false }: { isMobile?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const {
    optimisticLocale,
    isPending: langPending,
    handleLanguageChange,
  } = useLanguagePreference()
  // const {
  //   currentCurrency,
  //   isMounted: currMounted,
  //   isPending: currPending,
  //   handleCurrencyChange,
  // } = useCurrencyPreference()
  const {
    theme,
    isMounted: themeMounted,
    isPending: themePending,
    handleThemeChange,
  } = useThemePreference()
  // const activeCurrency = currMounted
  //   ? currentCurrency.code
  //   : SUPPORTED_CURRENCIES.SYP.code
  const activeTheme = themeMounted ? (theme ?? "system") : "system"

  const rowClass = cn(
    "flex items-center justify-between gap-3 rounded-xl px-2",
    isMobile ? "min-h-11 py-1.5" : "min-h-9 py-1"
  )
  const labelWrapClass = cn(
    "flex min-w-0 items-center gap-2.5 font-medium text-foreground/90",
    isMobile ? "text-[14px]" : "text-[12.5px]"
  )
  const iconClass = cn(
    "shrink-0 text-muted-foreground",
    isMobile ? "size-[18px]" : "size-4"
  )
  const trackClass = cn(
    "inline-flex w-fit shrink-0 items-center rounded-full bg-background/80 p-0.5 ring-1 ring-border/50",
    isMobile ? "h-8.5" : "h-7.5"
  )
  const getOptionClass = (selected: boolean) =>
    cn(
      "shrink-0 rounded-full font-medium transition-all duration-200",
      isMobile ? "h-7.5 px-3 text-xs" : "h-6.5 px-2.5 text-[11px]",
      selected
        ? "bg-foreground text-background shadow-2xs"
        : "text-muted-foreground hover:text-foreground"
    )
  // const currencies = SUPPORTED_CURRENCIES
  //   ? Object.values(SUPPORTED_CURRENCIES)
  //   : []
  return (
    <div
      className={cn(
        "rounded-2xl bg-muted/40 p-1.5",
        isMobile ? "space-y-1" : "space-y-0.5"
      )}
    >
      {/* اللغة */}
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <LanguagesIcon className={iconClass} />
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
          <SunMoonIcon className={iconClass} />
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
      {/* {currencies.length > 0 && (
        <div className={rowClass}>
          <div className={labelWrapClass}>
            <CoinsIcon className={iconClass} />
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
      )} */}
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
    "group flex w-full items-center justify-between rounded-xl text-start font-medium text-foreground transition-colors hover:bg-muted/70 active:bg-muted",
    isMobile
      ? "min-h-12 px-3.5 py-2.5 text-[15px]"
      : "min-h-10 px-3 py-2 text-[13px]"
  )
  const itemLeadingClass = cn(
    "flex min-w-0 items-center",
    isMobile ? "gap-3.5" : "gap-3"
  )
  const iconClass = cn(
    "shrink-0 text-muted-foreground transition-colors group-hover:text-foreground",
    isMobile ? "size-[18px]" : "size-4"
  )
  const chevronClass = cn(
    "shrink-0 text-muted-foreground/45 transition-transform duration-200 group-hover:text-muted-foreground ltr:rotate-180",
    isMobile ? "size-4" : "size-3.5"
  )

  const menuBody = (
    <div className={cn(isMobile ? "space-y-2.5" : "space-y-2")}>
      {/* بطاقة هوية المستخدم */}
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl bg-muted/45",
          isMobile ? "px-3.5 py-3" : "px-3 py-2.5"
        )}
      >
        <Avatar
          className={cn("shrink-0 border-0 ring-0", isMobile ? "size-11" : "size-9")}
        >
          <AvatarImage
            src={user.avatar}
            alt={user.name}
            className="object-cover"
          />
          <AvatarFallback className="bg-primary text-xs font-semibold text-background">
            {user.initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate font-semibold text-foreground",
              isMobile ? "text-[15px]" : "text-[13px]"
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
            <bdi>{user.role}</bdi> / <bdi>{user.username}</bdi>
          </p>
        </div>
      </div>

      {/* روابط الحساب */}
      <nav className="space-y-0.5">
        <Link
          href={APP_ROUTES.ACCOUNT}
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <span className={itemLeadingClass}>
            <UserIcon className={iconClass} />
            <span className="truncate">{t("account")}</span>
          </span>
          <ChevronLeftIcon className={chevronClass} />
        </Link>
        <Link
          href={APP_ROUTES.ACCOUNT_SECTIONS.ORDERS}
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <span className={itemLeadingClass}>
            <ShoppingBagIcon className={iconClass} />
            <span className="truncate">{t("orders")}</span>
          </span>
          <ChevronLeftIcon className={chevronClass} />
        </Link>
        <Link
          href={APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS}
          onClick={() => setOpen(false)}
          className={itemClass}
        >
          <span className={itemLeadingClass}>
            <HeartIcon className={iconClass} />
            <span className="truncate">{t("wishlist")}</span>
          </span>
          <ChevronLeftIcon className={chevronClass} />
        </Link>
        <Can permission={[PERMISSIONS.UPDATE_ORDER, PERMISSIONS.MANAGE_ORDERS]}>
          <Link
            href="/delivery/confirm"
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <span className={itemLeadingClass}>
              <PackageCheckIcon className={iconClass} />
              <span className="truncate">{t("deliveryConfirm")}</span>
            </span>
            <ChevronLeftIcon className={chevronClass} />
          </Link>
        </Can>
        <Can permission={PERMISSIONS.VIEW_DASHBOARD}>
          <Link
            href={APP_ROUTES.DASHBOARD.OVERVIEW}
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <span className={itemLeadingClass}>
              <LayoutDashboard className={iconClass} />
              <span className="truncate">{t("dashboard")}</span>
            </span>
            <ChevronLeftIcon className={chevronClass} />
          </Link>
        </Can>
      </nav>

      {/* مبدلات التفضيلات */}
      <InlinePreferences isMobile={isMobile} />

      {/* تسجيل الخروج */}
      <div className="pt-0.5">
        <LogoutAlertDialog onSuccess={() => setOpen(false)}>
          <button
            type="button"
            className={cn(
              "flex w-full items-center rounded-xl text-start font-medium text-destructive transition-colors hover:bg-destructive/10 active:bg-destructive/15",
              isMobile
                ? "min-h-12 gap-3.5 px-3.5 py-2.5 text-[15px]"
                : "min-h-10 gap-3 px-3 py-2 text-[13px]"
            )}
          >
            <LogOutIcon
              className={cn("shrink-0", isMobile ? "size-[18px]" : "size-4")}
            />
            <span>{t("log_out")}</span>
          </button>
        </LogoutAlertDialog>
      </div>
    </div>
  )

  const triggerButton = (
    <button
      type="button"
      aria-label={t("accountMenu")}
      title={user.name}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full p-0 transition-all duration-300 ease-out outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        open ? "ring-2 ring-primary/50" : "hover:ring-2 hover:ring-border"
      )}
    >
      <Avatar className="size-9 border-0 ring-0">
        <AvatarImage
          src={user.avatar}
          alt={user.name}
          className="object-cover"
        />
        <AvatarFallback className="bg-primary text-xs font-medium text-background">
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
          <BottomSheetHeader className="pb-1">
            <BottomSheetTitle className="text-base font-semibold">
              {t("accountMenu")}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="px-3.5 pt-2 pb-4">
            {menuBody}
          </BottomSheetBody>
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
        className="w-72 rounded-2xl border-border/70 bg-background p-3 shadow-xl"
      >
        {menuBody}
      </PopoverContent>
    </Popover>
  )
}