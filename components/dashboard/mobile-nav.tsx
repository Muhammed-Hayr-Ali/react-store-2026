"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useUser } from "@/lib/context/user-context"
import { useSidebar } from "@/components/ui/sidebar"
import {
  MobileMenu,
  MobileMenuBody,
  MobileMenuHeader,
} from "@/components/ui/mobile-menu"
import { SIDEBAR_CONFIG, SIDEBAR_SECTIONS } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

const ROW_CLASS =
  "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-normal text-foreground/85 transition-colors hover:bg-muted/60 hover:text-foreground active:bg-muted"
const ICON_CLASS = "size-4 shrink-0 text-muted-foreground"
const CHEVRON_CLASS = "size-4 shrink-0 text-muted-foreground/60"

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

export function MobileNav() {
  const t = useTranslations("DashboardSidebar")
  const isRtl = useLocale() === "ar"
  const dir: "rtl" | "ltr" = isRtl ? "rtl" : "ltr"
  const { user, permissions } = useUser()
  const { openMobile, setOpenMobile } = useSidebar()
  const { items, isActivePath } = useNavItems(permissions)

  if (!user) return null

  const sourceItems = items.length > 0 ? items : SIDEBAR_CONFIG.MAV_MAIN
  const close = () => setOpenMobile(false)
  const Chevron = isRtl ? ChevronLeft : ChevronRight

  return (
    <MobileMenu
      isOpen={openMobile}
      onOpenChange={setOpenMobile}
      className="top-13.75 md:hidden"
    >
     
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
      </MobileMenuBody>
    </MobileMenu>
  )
}