"use client"

import * as React from "react"
import {
  ChevronDownIcon,
  LogOutIcon,
  PackageCheckIcon,
  StoreIcon,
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
import { useSidebar } from "../ui/sidebar"

function HeaderInlinePreferences() {
  const t = useTranslations("Navigation.preferences")
  const { optimisticLocale, isPending: langPending, handleLanguageChange } =
    useLanguagePreference()
  const {
    theme,
    isMounted: themeMounted,
    isPending: themePending,
    handleThemeChange,
  } = useThemePreference()

  const activeTheme = themeMounted ? (theme ?? "system") : "system"
  const trackClass =
    "flex h-8.5 w-full items-center rounded-full bg-zinc-200/75 p-1 dark:bg-zinc-800/85"

  const getOptionClass = (selected: boolean) =>
    cn(
      "h-6.5 flex-1 rounded-full px-2 text-[11px] font-medium transition-all duration-200",
      selected
        ? "bg-white text-foreground shadow-xs dark:bg-zinc-950"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <div className="space-y-2 py-1">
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

      <div
        role="group"
        aria-label={t(PREFERENCES_CONFIG.appearance.name)}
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
                {Icon && <Icon aria-hidden="true" className="size-3" />}
                <span>{t(key)}</span>
              </button>
            )
          }
        )}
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

  const { isMobile, state } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile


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
          className="flex h-10 items-center gap-2.5 rounded-xl px-2 text-start transition-colors hover:bg-muted/50"
        >
          <Avatar className="size-8 shrink-0 rounded-full">
            <AvatarImage
              src={user.avatar}
              alt={user.name}
              className="object-cover"
            />
            <AvatarFallback className="rounded-full text-xs font-medium">
              {user.initials}
            </AvatarFallback>
          </Avatar>

        { !isCollapsed && <> <div className="hidden min-w-0 flex-col justify-center sm:flex">
            <p
              className="max-w-36 truncate text-xs leading-tight font-semibold text-foreground"
              title={user.name}
            >
              {user.name}
            </p>
       
          </div>

          <ChevronDownIcon
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180"
            )}
          /></>}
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