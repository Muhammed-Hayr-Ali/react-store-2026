"use client"

import * as React from "react"
import {
  ChevronsUpDown,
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
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Can } from "@/components/shared/can"
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { PREFERENCES_CONFIG } from "@/components/store/store-header/store-header-config"

function SidebarInlinePreferences() {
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
      {/* اللغة */}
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

      {/* المظهر */}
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
  const { isMobile } = useSidebar()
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
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <SidebarMenuButton size="lg" className="gap-3">
              <Avatar className="size-9 shrink-0 rounded-full group-data-[collapsible=icon]:size-8">
                <AvatarImage src={user.avatar} alt={user.name} className="object-cover" />
                <AvatarFallback className="rounded-full text-xs font-medium">
                  {user.initials}
                </AvatarFallback>
              </Avatar>

              <div className="flex min-w-0 flex-1 flex-col justify-center text-start group-data-[collapsible=icon]:hidden">
                <p
                  className="w-full truncate text-xs leading-tight font-semibold text-foreground"
                  title={user.name}
                >
                  {user.name}
                </p>

                <p
                  dir={dir}
                  className="mt-0.5 w-full truncate font-mono text-[11px] leading-tight text-muted-foreground"
                >
                  <bdi>{user.role}</bdi>/<bdi>{user.username}</bdi>
                </p>
              </div>
              <ChevronsUpDown className="ms-auto size-4 shrink-0 group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </PopoverTrigger>

          <PopoverContent
            dir={dir}
            side={isMobile ? "top" : isRtl ? "left" : "right"}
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

              <SidebarInlinePreferences />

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
      </SidebarMenuItem>
    </SidebarMenu>
  )
}