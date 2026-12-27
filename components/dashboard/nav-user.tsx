"use client"

import * as React from "react"
import {
  ChevronLeftIcon,
  LanguagesIcon,
  LogOutIcon,
  ScanBarcodeIcon,
  SunMoonIcon,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import { Link, usePathname } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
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
import { Can } from "@/components/shared/can"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { PREFERENCES_CONFIG } from "@/components/store/store-header-v2/store-header-config"
import { SIDEBAR_CONFIG } from "./sidebar-config"

const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"])

function getRoleBadgeStyle(role?: string | null): string {
  switch (role?.toLowerCase()) {
    case "admin":
    case "super_admin":
    case "owner":
      return "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300"
    case "manager":
    case "moderator":
      return "border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300"
    case "staff":
    case "editor":
      return "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
    default:
      return "border-primary/25 bg-primary/10 text-primary"
  }
}

function HeaderInlinePreferences({ isMobile = false }: { isMobile?: boolean }) {
  const t = useTranslations("Navigation.preferences")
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

  const rowClass = cn(
    "flex items-center justify-between gap-3 px-1",
    isMobile ? "min-h-11 py-1.5" : "min-h-9 py-1"
  )
  const labelWrapClass = cn(
    "flex min-w-0 items-center gap-2.5 font-medium text-foreground/85",
    isMobile ? "text-[14px]" : "text-[12.5px]"
  )
  const iconClass = cn(
    "shrink-0 text-muted-foreground",
    isMobile ? "size-[18px]" : "size-4"
  )
  const trackClass = cn(
    "inline-flex w-fit shrink-0 items-center rounded-full bg-muted/60 p-0.5",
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

  return (
    <div
      className={cn(
        "border-t border-border/50 pt-2.5",
        isMobile ? "space-y-1" : "space-y-0.5"
      )}
    >
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <LanguagesIcon aria-hidden="true" className={iconClass} />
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

      <div className={rowClass}>
        <div className={labelWrapClass}>
          <SunMoonIcon aria-hidden="true" className={iconClass} />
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
    </div>
  )
}

export function NavUser() {
  const t = useTranslations("StoreHeader")
  const { user } = useUser()
  const locale = useLocale()
  const pathname = usePathname()
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)

  if (!user) return null

  const baseLocale = locale.split("-")[0]?.toLowerCase() ?? ""
  const dir: "rtl" | "ltr" = RTL_LOCALES.has(baseLocale) ? "rtl" : "ltr"

  const getItemClass = (active: boolean) =>
    cn(
      "group flex w-full items-center justify-between rounded-xl text-start font-medium transition-colors active:bg-muted",
      isMobile
        ? "min-h-12 px-3 py-2.5 text-[15px]"
        : "min-h-10 px-3 py-2 text-[13px]",
      active
        ? "bg-primary/10 text-primary"
        : "text-foreground/85 hover:bg-muted/70 hover:text-foreground"
    )
  const getIconClass = (active: boolean) =>
    cn(
      "shrink-0 transition-colors",
      isMobile ? "size-[18px]" : "size-4",
      active
        ? "text-primary"
        : "text-muted-foreground group-hover:text-foreground"
    )
  const chevronClass = cn(
    "shrink-0 text-muted-foreground/50 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 ltr:rotate-180",
    isMobile ? "size-4" : "size-3.5"
  )

  const menuBody = (
    <div className={cn(isMobile ? "space-y-3" : "space-y-2.5")}>
      <div className="flex items-center gap-3 px-1">
        <Avatar
          className={cn(
            "shrink-0 rounded-full after:border-0 after:content-none",
            isMobile ? "size-11" : "size-9"
          )}
        >
          <AvatarImage
            src={user.avatar}
            alt={user.name}
            className="object-cover"
          />
          <AvatarFallback className="rounded-full bg-muted text-xs font-semibold text-foreground">
            {user.initials}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1 text-start">
          <p
            className={cn(
              "truncate font-semibold text-foreground",
              isMobile ? "text-[15px]" : "text-[13px]"
            )}
          >
            {user.name}
          </p>
          {user.username && (
            <p
              dir={dir}
              className={cn(
                "mt-0.5 truncate text-start font-mono font-normal text-muted-foreground",
                isMobile ? "text-xs" : "text-[11px]"
              )}
            >
              <bdi>{user.username}</bdi>
            </p>
          )}
        </div>

        {user.role && (
          <span
            className={cn(
              "ms-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] leading-none font-medium tracking-wide capitalize",
              getRoleBadgeStyle(user.role)
            )}
          >
            {user.role}
          </span>
        )}
      </div>

      <nav
        aria-label={t("accountMenu")}
        className="space-y-0.5 border-t border-border/50 pt-2"
      >
        {SIDEBAR_CONFIG.NAV_USER.map((item) => {
          const Icon = item.icon
          const active = pathname === item.url
          const link = (
            <Link
              key={item.key}
              href={item.url}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={getItemClass(active)}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon
                  aria-hidden="true"
                  className={getIconClass(active)}
                />
                <span className="truncate">{t(item.label)}</span>
              </span>
              <ChevronLeftIcon aria-hidden="true" className={chevronClass} />
            </Link>
          )

          return item.requiredPermissions ? (
            <Can key={item.key} permission={item.requiredPermissions}>
              {link}
            </Can>
          ) : (
            link
          )
        })}

        <Can permission={PERMISSIONS.MANAGE_POS}>
          <Link
            href={APP_ROUTES.POS}
            aria-current={pathname === APP_ROUTES.POS ? "page" : undefined}
            onClick={() => setOpen(false)}
            className={getItemClass(pathname === APP_ROUTES.POS)}
          >
            <span className="flex min-w-0 items-center gap-3">
              <ScanBarcodeIcon
                aria-hidden="true"
                className={getIconClass(pathname === APP_ROUTES.POS)}
              />
              <span className="truncate">{t("POS")}</span>
            </span>
            <ChevronLeftIcon aria-hidden="true" className={chevronClass} />
          </Link>
        </Can>
      </nav>

      <HeaderInlinePreferences isMobile={isMobile} />

      <div className="border-t border-border/50 pt-1.5">
        <LogoutAlertDialog onSuccess={() => setOpen(false)}>
          <button
            type="button"
            className={cn(
              "flex w-full cursor-pointer items-center gap-3 rounded-xl text-start font-medium text-destructive transition-colors hover:bg-destructive/10 active:bg-destructive/15",
              isMobile
                ? "min-h-12 px-3 py-2.5 text-[15px]"
                : "min-h-10 px-3 py-2 text-[13px]"
            )}
          >
            <LogOutIcon
              aria-hidden="true"
              className={cn(
                "shrink-0 text-destructive",
                isMobile ? "size-4.5" : "size-4"
              )}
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
        "relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full p-0 transition-all duration-300 ease-out outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        open ? "ring-2 ring-primary/50" : "hover:ring-2 hover:ring-border"
      )}
    >
      <Avatar className="size-9 rounded-full after:border-0 after:content-none">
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
        side="bottom"
        align="end"
        sideOffset={8}
        className="w-72 rounded-2xl border-border/70 bg-background/95 p-3 shadow-xl backdrop-blur-md"
      >
        {menuBody}
      </PopoverContent>
    </Popover>
  )
}