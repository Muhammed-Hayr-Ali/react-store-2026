"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import {
  ChevronLeft,
  ChevronRight,
  LanguagesIcon,
  LogOut,
  SunMoonIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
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
import { SIDEBAR_CONFIG, SIDEBAR_SECTIONS } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"
import { APP_ROUTES } from "@/lib/config/app-routes"

const ROW_CLASS =
  "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-normal text-foreground/85 transition-colors hover:bg-muted/60 hover:text-foreground active:bg-muted"
const ICON_CLASS = "size-4 shrink-0 text-muted-foreground"
const CHEVRON_CLASS = "size-4 shrink-0 text-muted-foreground/60"

interface PreferenceOption {
  value: string
  label: string
  lang?: string
}

function PreferenceSegmentedRow({
  icon: Icon,
  label,
  options,
  value,
  disabled,
  onSelect,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  options: readonly PreferenceOption[]
  value: string
  disabled?: boolean
  onSelect: (val: string) => void
}) {
  return (
    <div className="flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-sm font-normal text-foreground/85">
      <div className="flex min-w-0 items-center gap-3">
        <Icon className={ICON_CLASS} />
        <span className="truncate leading-none">{label}</span>
      </div>

      <div
        role="group"
        aria-label={label}
        className="inline-flex h-7 w-fit shrink-0 items-center rounded-full bg-muted p-0.5 leading-none"
      >
        {options.map((opt) => {
          const selected = value === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              lang={opt.lang}
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onSelect(opt.value)}
              className={cn(
                "inline-flex h-6 shrink-0 items-center justify-center rounded-full px-2.5 text-xs leading-none font-medium transition-colors",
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
    </div>
  )
}

function MenuLinkRow({
  href,
  icon: Icon,
  label,
  chevron: Chevron,
  active = false,
  onClick,
}: {
  href: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  chevron: React.ComponentType<{ className?: string }>
  active?: boolean
  onClick: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        ROW_CLASS,
        active &&
          "bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary"
      )}
    >
      <Icon className={cn(ICON_CLASS, active && "text-primary")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Chevron className={CHEVRON_CLASS} />
    </Link>
  )
}

function MobileUserPreferences() {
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

  const languageOptions: PreferenceOption[] =
    PREFERENCES_CONFIG.language.options.map((opt) => ({
      value: opt.value,
      label: opt.label,
      lang: opt.value,
    }))

  const appearanceOptions: PreferenceOption[] =
    PREFERENCES_CONFIG.appearance.options.map((opt) => ({
      value: opt.value,
      label: tPrefs(opt.key),
    }))

  return (
    <div className="mt-1 space-y-0.5 border-t border-border/60 pt-1.5">
      <PreferenceSegmentedRow
        icon={LanguagesIcon}
        label={tPrefs(PREFERENCES_CONFIG.language.name)}
        options={languageOptions}
        value={optimisticLocale}
        disabled={langPending}
        onSelect={handleLanguageChange}
      />

      <PreferenceSegmentedRow
        icon={SunMoonIcon}
        label={tPrefs(PREFERENCES_CONFIG.appearance.name)}
        options={appearanceOptions}
        value={activeTheme}
        disabled={themePending}
        onSelect={handleThemeChange}
      />
    </div>
  )
}

export function MobileNav() {
  const tHeader = useTranslations("StoreHeader")
  const t = useTranslations("DashboardSidebar")
  const isRtl = useLocale() === "ar"
  const dir: "rtl" | "ltr" = isRtl ? "rtl" : "ltr"
  const { user, permissions } = useUser()
  const { openMobile, setOpenMobile } = useSidebar()
  const { items, isActivePath } = useNavItems(permissions)
  const [confirmLogout, setConfirmLogout] = React.useState(false)

  if (!user) return null

  const sourceItems = items.length > 0 ? items : SIDEBAR_CONFIG.MAV_MAIN
  const userItems = SIDEBAR_CONFIG.NAV_USER.filter(
    (item) =>
      !item.requiredPermissions ||
      item.requiredPermissions.some((p) => permissions.includes(p))
  )

  const close = () => setOpenMobile(false)
  const Chevron = isRtl ? ChevronLeft : ChevronRight

  return (
    <>
      <MobileMenu
        isOpen={openMobile}
        onOpenChange={setOpenMobile}
        className="top-14 md:hidden"
      >
        <MobileMenuHeader showCloseButton={false}>
          <Link href={APP_ROUTES.ACCOUNT}>
            <Avatar className="size-10 shrink-0 after:border-0 after:content-none">
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback className="text-xs font-medium text-foreground">
                {user.name?.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 text-start">
              <p className="truncate text-sm font-medium text-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs font-normal text-muted-foreground">
                {user.email}
              </p>
            </div>
          </Link>
        </MobileMenuHeader>

        <MobileMenuBody dir={dir} className="px-2">
          <div className="space-y-2 py-1">
            {SIDEBAR_SECTIONS.map((section) => {
              const sectionItems = sourceItems.filter(
                (item) => item.section === section
              )
              if (sectionItems.length === 0) return null

              return (
                <div key={section} className="space-y-0.5">
                  <p className="px-3 py-1 text-xs font-medium text-muted-foreground">
                    {t(`SECTION_${section}`)}
                  </p>
                  {sectionItems.map((item) => (
                    <MenuLinkRow
                      key={item.key}
                      href={item.url}
                      icon={item.icon}
                      label={t(item.label)}
                      chevron={Chevron}
                      active={isActivePath(item.url)}
                      onClick={close}
                    />
                  ))}
                </div>
              )
            })}
          </div>

          <div className="mx-1.5 mt-1.5 space-y-0.5 border-t border-border/60 pt-1.5">
            {userItems.map((item) => (
              <MenuLinkRow
                key={item.key}
                href={item.url}
                icon={item.icon}
                label={tHeader(item.label)}
                chevron={Chevron}
                onClick={close}
              />
            ))}

            <MobileUserPreferences />
          </div>
        </MobileMenuBody>

        <MobileMenuFooter dir={dir}>
          <button
            type="button"
            onClick={() => {
              close()
              setConfirmLogout(true)
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-destructive/10 text-sm font-medium text-destructive transition-colors hover:bg-destructive/15"
          >
            <LogOut className="size-4 shrink-0 text-destructive" />
            <span>{t("NAV_LOG_OUT")}</span>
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
