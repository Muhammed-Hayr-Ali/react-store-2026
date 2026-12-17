"use client"

import * as React from "react"
import { ChevronRight, LanguagesIcon, SunMoonIcon } from "lucide-react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
import { PREFERENCES_CONFIG } from "@/components/store/store-header/store-header-config"
import { SIDEBAR_SECTIONS, type SidebarItem } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

// Soft tinted pill on the active page.
const ITEM_CLASS = [
  "h-9 gap-3 rounded-lg text-start text-sm text-sidebar-foreground/75 transition-colors",
  "[&>svg]:size-[18px]",
  "data-[active=true]:bg-primary/10 data-[active=true]:font-semibold data-[active=true]:text-primary",
  "data-[active=true]:hover:bg-primary/15 data-[active=true]:hover:text-primary",
].join(" ")

interface NavMainProps {
  permissions?: string[]
  query?: string
  onNavigate?: () => void
}

function MobilePreferencesGroup() {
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
    "inline-flex h-7 w-fit shrink-0 items-center rounded-full bg-muted p-0.5"

  const getOptionClass = (selected: boolean) =>
    cn(
      "h-6 shrink-0 rounded-full px-2 text-[11px] font-medium transition-colors",
      selected
        ? "bg-background text-foreground shadow-2xs"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <SidebarGroup className="px-2 pt-2 pb-4 md:hidden">
      <div aria-hidden className="mx-2 mb-2 h-px bg-border/60" />

      <div className="space-y-1 px-1">
        {/* صف اللغة */}
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5 text-sm text-sidebar-foreground/80">
            <LanguagesIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {tPrefs(PREFERENCES_CONFIG.language.name)}
            </span>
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

        {/* صف المظهر */}
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5 text-sm text-sidebar-foreground/80">
            <SunMoonIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {tPrefs(PREFERENCES_CONFIG.appearance.name)}
            </span>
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
    </SidebarGroup>
  )
}

export function NavMain({
  permissions = [],
  query = "",
  onNavigate,
}: NavMainProps) {
  // Resolve the sidebar state, labels, and the entries this user may see.
  const t = useTranslations("DashboardSidebar")
  const locale = useLocale()
  const { state, isMobile } = useSidebar()
  const isCollapsed = state === "collapsed"
  const { items, isActivePath } = useNavItems(permissions)

  // Search matches page names, including sub-pages.
  const needle = query.trim().toLocaleLowerCase(locale)
  const matches = (label: string) =>
    t(label).toLocaleLowerCase(locale).includes(needle)

  const filteredItems = needle
    ? items.flatMap((item) => {
        if (!item.items) return matches(item.label) ? [item] : []
        return item.items
          .filter((child) => matches(child.label) || matches(item.label))
          .map((child) => ({
            ...child,
            icon: item.icon,
            section: item.section,
          }))
      })
    : items

  const renderItem = (item: SidebarItem) => {
    const IconComponent = item.icon

    if (item.items) {
      return (
        <NavGroup
          key={item.key}
          item={item}
          isCollapsed={isCollapsed}
          isRtl={locale === "ar"}
          isActivePath={isActivePath}
          onLinkClick={() => onNavigate?.()}
        />
      )
    }

    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton
          tooltip={{
            children: t(item.label),
            side: locale === "ar" ? "left" : "right",
          }}
          asChild
          isActive={isActivePath(item.url)}
          className={ITEM_CLASS}
        >
          <Link href={item.url} onClick={onNavigate}>
            <IconComponent />
            <span>{t(item.label)}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  // Drop sections the current user has no entries in.
  const sections = SIDEBAR_SECTIONS.map((section) => ({
    section,
    items: filteredItems.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0)

  return (
    <nav className="py-2">
      {sections.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t("NO_RESULTS")}
        </p>
      )}
      {sections.map(({ section, items }, index) => (
        <SidebarGroup key={section} className="px-2 py-1">
          {/* Labels are hidden in icon mode, so a short rule divides sections. */}
          {isCollapsed && index > 0 && (
            <div aria-hidden className="mx-auto mb-2 h-px w-5 bg-border" />
          )}
          {!isCollapsed && (
            <SidebarGroupLabel className="h-7 px-3 text-[11px] font-semibold text-muted-foreground/80">
              {t(`SECTION_${section}`)}
            </SidebarGroupLabel>
          )}
          <SidebarMenu className="gap-0.5">{items.map(renderItem)}</SidebarMenu>
        </SidebarGroup>
      ))}

      {isMobile && <MobilePreferencesGroup />}
    </nav>
  )
}

interface NavGroupProps {
  item: SidebarItem
  isCollapsed: boolean
  isRtl: boolean
  isActivePath: (url: string) => boolean
  onLinkClick: () => void
}

function NavGroup({
  item,
  isCollapsed,
  isRtl,
  isActivePath,
  onLinkClick,
}: NavGroupProps) {
  const t = useTranslations("DashboardSidebar")
  const IconComponent = item.icon
  const label = t(item.label)
  const endSide = isRtl ? "left" : "right"
  const hasActiveChild = Boolean(
    item.items?.some((sub) => isActivePath(sub.url))
  )

  // Open the group whenever navigation lands on one of its children.
  const [open, setOpen] = React.useState(hasActiveChild)
  const [popoverOpen, setPopoverOpen] = React.useState(false)
  const [wasActive, setWasActive] = React.useState(hasActiveChild)
  if (wasActive !== hasActiveChild) {
    setWasActive(hasActiveChild)
    if (hasActiveChild) setOpen(true)
  }

  const contentRef = React.useRef<HTMLDivElement>(null)

  // On first render, make sure the current sub-page is not below the fold.
  React.useEffect(() => {
    if (!hasActiveChild || isCollapsed) return
    const timer = window.setTimeout(() => {
      contentRef.current?.scrollIntoView({ block: "nearest" })
    }, 250)
    return () => window.clearTimeout(timer)
    // Runs on mount and when leaving icon mode; later opens are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCollapsed])

  // Scroll the newly revealed links into view so none stay below the fold.
  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      window.setTimeout(() => {
        contentRef.current?.scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        })
      }, 220)
    }
  }

  // The inline sub-menu is hidden in icon mode, so use a flyout popover instead.
  if (isCollapsed) {
    return (
      <SidebarMenuItem>
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger asChild>
            <SidebarMenuButton
              tooltip={{ children: label, side: endSide }}
              isActive={hasActiveChild}
              aria-label={label}
              className={ITEM_CLASS}
            >
              {IconComponent && <IconComponent />}
              <span>{label}</span>
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent
            dir={isRtl ? "rtl" : "ltr"}
            side={endSide}
            align="start"
            sideOffset={8}
            className="block! w-52 gap-0! rounded-xl p-1!"
          >
            <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground select-none">
              {label}
            </div>
            <div aria-hidden className="my-1 h-px w-full bg-border" />
            <div className="flex flex-col gap-0.5">
              {item.items?.map((sub) => (
                <Link
                  key={sub.key}
                  href={sub.url}
                  onClick={() => {
                    setPopoverOpen(false)
                    onLinkClick()
                  }}
                  className={`flex w-full items-center rounded-lg px-2 py-1.5 text-sm leading-tight transition-colors hover:bg-accent hover:text-accent-foreground ${
                    isActivePath(sub.url)
                      ? "bg-accent font-medium text-accent-foreground"
                      : "text-foreground"
                  }`}
                >
                  {t(sub.label)}
                </Link>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    )
  }

  return (
    <Collapsible
      asChild
      open={open}
      onOpenChange={handleOpenChange}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            isActive={hasActiveChild && !open}
            className={ITEM_CLASS}
          >
            {IconComponent && <IconComponent />}
            <span>{label}</span>
            <ChevronRight className="ms-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 rtl:rotate-180 rtl:group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent ref={contentRef}>
          <SidebarMenuSub className="mx-0 my-0.5 ms-3.5 gap-0.5 border-s px-0 ps-2.5 pe-0">
            {item.items?.map((sub) => (
              <SidebarMenuSubItem key={sub.key} className="m-0">
                <SidebarMenuSubButton
                  asChild
                  isActive={isActivePath(sub.url)}
                  className="h-9 rounded-lg px-2 text-sm data-[active=true]:bg-primary/10 data-[active=true]:font-semibold data-[active=true]:text-primary md:h-8"
                >
                  <Link href={sub.url} onClick={onLinkClick}>
                    <span>{t(sub.label)}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}