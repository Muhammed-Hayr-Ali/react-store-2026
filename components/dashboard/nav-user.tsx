"use client"

import * as React from "react"
import {
  LanguagesIcon,
  LogOutIcon,
  PackageCheckIcon,
  StoreIcon,
  SunMoonIcon,
  UserIcon,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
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
import { Can } from "@/components/shared/can"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { PREFERENCES_CONFIG } from "@/components/store/store-header/store-header-config"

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

function HeaderInlinePreferences() {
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
  const rowClass = "flex items-center justify-between gap-2 px-1 py-1"
  const labelWrapClass =
    "flex min-w-0 items-center gap-2 text-xs font-medium text-foreground"
  const trackClass =
    "inline-flex h-7 w-fit shrink-0 items-center rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800/85"

  const getOptionClass = (selected: boolean) =>
    cn(
      "h-6 shrink-0 rounded-full px-2 text-[10.5px] font-medium transition-all duration-200",
      selected
        ? "bg-white text-foreground shadow-2xs dark:bg-zinc-950"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <div className="space-y-1 py-0.5">
      {/* اللغة */}
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <LanguagesIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {t(PREFERENCES_CONFIG.language.name)}
          </span>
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
          <SunMoonIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span>{t(PREFERENCES_CONFIG.appearance.name)}</span>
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
  const isRtl = locale === "ar"
  const dir: "rtl" | "ltr" = isRtl ? "rtl" : "ltr"
  const [open, setOpen] = React.useState(false)

  if (!user) return null

  const itemClass =
    "group flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-start text-xs font-normal text-foreground transition-colors hover:bg-muted/60 hover:text-primary"
  const iconClass =
    "size-3.5 text-muted-foreground transition-colors group-hover:text-primary"

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
     <button
  type="button"
  aria-label={user.name}
  className={cn(
    "group relative flex size-9.5 shrink-0 cursor-pointer items-center justify-center rounded-full bg-linear-to-br from-sky-400 via-blue-500 to-indigo-600 p-[2px] ring-0 ring-zinc-400/0 transition-[box-shadow,ring-color] duration-500 ease-in-out",
    "hover:ring-4 hover:ring-zinc-400/25 dark:hover:ring-zinc-500/25",
    "focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
    open && "ring-4 ring-zinc-400/30 dark:ring-zinc-500/30"
  )}
>
  <Avatar className="size-full rounded-full border-2 border-background bg-background after:border-0 after:content-none">
    <AvatarImage
      src={user.avatar}
      alt={user.name}
      className="object-cover"
    />
    <AvatarFallback className="rounded-full bg-muted text-xs font-semibold text-foreground">
      {user.initials}
    </AvatarFallback>
  </Avatar>
</button>
      </PopoverTrigger>

      <PopoverContent
        dir={dir}
        side="bottom"
        align="end"
        sideOffset={8}
        className="w-64 rounded-2xl border-border/70 bg-background p-2.5 shadow-xl"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <Avatar className="size-9 shrink-0 rounded-full">
              <AvatarImage
                src={user.avatar}
                alt={user.name}
                className="object-cover"
              />
              <AvatarFallback className="rounded-full text-xs font-medium">
                {user.initials}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 text-start">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>
              {user.username && (
                <p
                  dir={dir}
                  className="mt-0.5 truncate text-start font-mono text-[11px] text-muted-foreground"
                >
                  <bdi>{user.username}</bdi>
                </p>
              )}
            </div>

            {user.role && (
              <span
                className={cn(
                  "ms-auto shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] leading-none font-medium tracking-wide capitalize",
                  getRoleBadgeStyle(user.role)
                )}
              >
                {user.role}
              </span>
            )}
          </div>

          <div className="my-1 border-t border-border/60" />

          <Link
            href={APP_ROUTES.HOME}
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <StoreIcon className={iconClass} />
            <span>{t("store")}</span>
          </Link>

          <Link
            href={APP_ROUTES.ACCOUNT}
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <UserIcon className={iconClass} />
            <span>{t("profile")}</span>
          </Link>

          <Can
            permission={[PERMISSIONS.UPDATE_ORDER, PERMISSIONS.MANAGE_ORDERS]}
          >
            <Link
              href="/delivery/confirm"
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <PackageCheckIcon className={iconClass} />
              <span>{t("deliveryConfirm")}</span>
            </Link>
          </Can>

          <div className="my-1 border-t border-border/60" />

          <HeaderInlinePreferences />

          <div className="my-1 border-t border-border/60" />

          <LogoutAlertDialog onSuccess={() => setOpen(false)}>
            <button
              type="button"
              className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-start text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOutIcon className="size-3.5" />
              <span>{t("log_out")}</span>
            </button>
          </LogoutAlertDialog>
        </div>
      </PopoverContent>
    </Popover>
  )
}
