"use client"

import * as React from "react"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  SIDEBAR_SECTIONS,
  type SidebarItem,
} from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

// Active page is a solid pill; everything else stays quiet.
const ITEM_CLASS = [
  "h-10 gap-3 rounded-xl px-3 text-start text-sm text-sidebar-foreground/70 transition-all",
  "[&>svg]:size-[18px]",
  "data-[active=true]:bg-primary data-[active=true]:font-semibold data-[active=true]:text-primary-foreground data-[active=true]:shadow-sm",
  "data-[active=true]:hover:bg-primary/90 data-[active=true]:hover:text-primary-foreground",
].join(" ")

interface NavMainProps {
  permissions?: string[]
  query?: string
  onNavigate?: () => void
}

export function NavMain({
  permissions = [],
  query = "",
  onNavigate,
}: NavMainProps) {
  // Resolve the sidebar state, labels, and the entries this user may see.
  const t = useTranslations("DashboardSidebar")
  const locale = useLocale()
  const { state } = useSidebar()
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
    <nav className="pb-2">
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
          <SidebarMenu className="gap-1 md:gap-0.5">
            {items.map(renderItem)}
          </SidebarMenu>
        </SidebarGroup>
      ))}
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

  // The inline sub-menu is hidden in icon mode, so use a flyout menu instead.
  if (isCollapsed) {
    return (
      <SidebarMenuItem>
        <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              tooltip={{ children: label, side: endSide }}
              isActive={hasActiveChild}
              aria-label={label}
              className={ITEM_CLASS}
            >
              {IconComponent && <IconComponent />}
              <span>{label}</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={endSide}
            align="start"
            sideOffset={8}
            className="min-w-52"
          >
            <DropdownMenuLabel>{label}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {item.items?.map((sub) => (
              <DropdownMenuItem key={sub.key} asChild>
                <Link
                  href={sub.url}
                  className={
                    isActivePath(sub.url) ? "bg-accent font-medium" : undefined
                  }
                >
                  {t(sub.label)}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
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
          <SidebarMenuSub className="ms-5 me-0 gap-1 pe-0">
            {item.items?.map((sub) => (
              <SidebarMenuSubItem key={sub.key}>
                <SidebarMenuSubButton
                  asChild
                  isActive={isActivePath(sub.url)}
                  className="h-10 rounded-lg text-[15px] data-[active=true]:bg-primary/10 data-[active=true]:font-semibold data-[active=true]:text-primary md:h-8 md:text-sm"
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
