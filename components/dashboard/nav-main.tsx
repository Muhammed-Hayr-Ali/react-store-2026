
"use client"

import * as React from "react"
import { ChevronRight } from "lucide-react"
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
import { SIDEBAR_SECTIONS, type SidebarItem } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

const ITEM_CLASS = [
  "h-10 gap-3 rounded-lg px-3 text-start text-sm font-normal text-foreground/85 transition-colors",
  "hover:bg-muted/60 hover:text-foreground",
  "[&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground",
  "data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary data-[active=true]:[&>svg]:text-primary",
  "data-[active=true]:hover:bg-primary/15 data-[active=true]:hover:text-primary",
].join(" ")

function scrollElementIntoScrollArea(
  target: HTMLElement | null,
  behavior: ScrollBehavior = "auto"
) {
  if (!target) return

  const viewport = target.closest<HTMLElement>(
    '[data-radix-scroll-area-viewport], [data-slot="scroll-area-viewport"]'
  )
  if (!viewport) return

  const targetRect = target.getBoundingClientRect()
  const viewportRect = viewport.getBoundingClientRect()
  const padding = 8

  if (targetRect.bottom > viewportRect.bottom - padding) {
    const delta = targetRect.bottom - (viewportRect.bottom - padding)
    viewport.scrollTo({
      top: viewport.scrollTop + delta,
      behavior,
    })
  } else if (targetRect.top < viewportRect.top + padding) {
    const delta = viewportRect.top + padding - targetRect.top
    viewport.scrollTo({
      top: Math.max(0, viewport.scrollTop - delta),
      behavior,
    })
  }
}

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
  const t = useTranslations("DashboardSidebar")
  const locale = useLocale()
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"
  const { items, isActivePath } = useNavItems(permissions)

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

  const sections = SIDEBAR_SECTIONS.map((section) => ({
    section,
    items: filteredItems.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0)

  return (
    <nav className="py-2">
      {sections.length === 0 && (
        <p className="px-4 py-6 text-center text-sm font-normal text-muted-foreground">
          {t("NO_RESULTS")}
        </p>
      )}
      {sections.map(({ section, items }, index) => (
        <SidebarGroup key={section} className="px-2 py-1">
          {isCollapsed && index > 0 && (
            <div aria-hidden className="mx-auto mb-2 h-px w-5 bg-border" />
          )}
          {!isCollapsed && (
            <SidebarGroupLabel className="h-7 px-3 text-xs font-medium text-muted-foreground">
              {t(`SECTION_${section}`)}
            </SidebarGroupLabel>
          )}
          <SidebarMenu className="gap-0.5">{items.map(renderItem)}</SidebarMenu>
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

  const [open, setOpen] = React.useState(hasActiveChild)
  const [popoverOpen, setPopoverOpen] = React.useState(false)
  const [wasActive, setWasActive] = React.useState(hasActiveChild)
  if (wasActive !== hasActiveChild) {
    setWasActive(hasActiveChild)
    if (hasActiveChild) setOpen(true)
  }

  const contentRef = React.useRef<HTMLDivElement>(null)
  const scrollTimerRef = React.useRef<number | null>(null)

  const clearScrollTimer = React.useCallback(() => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current)
      scrollTimerRef.current = null
    }
  }, [])

  React.useEffect(() => {
    return () => clearScrollTimer()
  }, [clearScrollTimer])

  React.useEffect(() => {
    if (!hasActiveChild || isCollapsed) return
    clearScrollTimer()
    scrollTimerRef.current = window.setTimeout(() => {
      scrollElementIntoScrollArea(contentRef.current, "auto")
    }, 260)
    return () => clearScrollTimer()
  }, [hasActiveChild, isCollapsed, clearScrollTimer])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    clearScrollTimer()
    if (next) {
      scrollTimerRef.current = window.setTimeout(() => {
        scrollElementIntoScrollArea(contentRef.current, "smooth")
      }, 240)
    }
  }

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
            <div className="px-2 py-1 text-xs font-medium text-muted-foreground select-none">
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
                  className={cn(
                    "flex w-full items-center rounded-lg px-2 py-1.5 text-sm leading-tight transition-colors hover:bg-muted/60 hover:text-foreground",
                    isActivePath(sub.url)
                      ? "bg-primary/10 font-medium text-primary"
                      : "font-normal text-foreground/85"
                  )}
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
            <ChevronRight className="ms-auto size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 rtl:rotate-180 rtl:group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent ref={contentRef}>
          <SidebarMenuSub className="mx-0 my-0.5 ms-3.5 gap-0.5 border-s px-0 ps-2.5 pe-0">
            {item.items?.map((sub) => (
              <SidebarMenuSubItem key={sub.key} className="m-0">
                <SidebarMenuSubButton
                  asChild
                  isActive={isActivePath(sub.url)}
                  className="h-9 rounded-lg px-2 text-sm font-normal text-foreground/85 hover:bg-muted/60 hover:text-foreground data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary md:h-8"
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