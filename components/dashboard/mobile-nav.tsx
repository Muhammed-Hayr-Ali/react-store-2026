"use client"

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useUser } from "@/lib/context/user-context"
import { useSidebar } from "@/components/ui/sidebar"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { SIDEBAR_CONFIG, SIDEBAR_SECTIONS } from "./sidebar-config"
import { useNavItems } from "./use-nav-items"

const ROW_CLASS =
  "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium text-foreground/85 transition-colors hover:bg-muted/70 hover:text-foreground active:bg-muted"
const ICON_CLASS = "size-4 shrink-0 text-muted-foreground transition-colors"
const CHEVRON_CLASS =
  "size-4 shrink-0 text-muted-foreground/50 transition-transform duration-200"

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
          "bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary"
      )}
    >
      <Icon className={cn(ICON_CLASS, active && "text-primary")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Chevron className={cn(CHEVRON_CLASS, active && "text-primary/70")} />
    </Link>
  )
}

export function MobileNav() {
  const t = useTranslations("DashboardSidebar")
  const locale = useLocale()
  const baseLocale = locale.split("-")[0]?.toLowerCase() ?? ""
  const isRtl = ["ar", "he", "fa", "ur"].includes(baseLocale)
  const dir: "rtl" | "ltr" = isRtl ? "rtl" : "ltr"
  const { user, permissions } = useUser()
  const { openMobile, setOpenMobile } = useSidebar()
  const { items, isActivePath } = useNavItems(permissions)

  if (!user) return null

  const sourceItems = items.length > 0 ? items : SIDEBAR_CONFIG.MAV_MAIN
  const close = () => setOpenMobile(false)
  const Chevron = isRtl ? ChevronLeft : ChevronRight

  const visibleSections = SIDEBAR_SECTIONS.map((section) => ({
    section,
    sectionItems: sourceItems.filter((item) => item.section === section),
  })).filter((group) => group.sectionItems.length > 0)

  return (
    <BottomSheet open={openMobile} onOpenChange={setOpenMobile}>
      <BottomSheetContent
        dir={dir}
        ariaLabel={t("SECTION_MAIN")}
        className="flex max-h-[85dvh] flex-col overflow-hidden md:hidden"
      >
        <BottomSheetHeader className="shrink-0 pb-1">
          <BottomSheetTitle className="text-base font-semibold">
            {t("SECTION_MAIN")}
          </BottomSheetTitle>
        </BottomSheetHeader>

        <BottomSheetBody className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <nav aria-label={t("SECTION_MAIN")} className="space-y-3">
            {visibleSections.map(({ section, sectionItems }, index) => (
              <div
                key={section}
                className={cn(
                  "space-y-0.5",
                  index > 0 && "border-t border-border/50 pt-2.5"
                )}
              >
                <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">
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
            ))}
          </nav>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}