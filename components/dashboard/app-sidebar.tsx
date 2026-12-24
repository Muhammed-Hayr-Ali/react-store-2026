"use client"

import * as React from "react"
import { useLocale } from "next-intl"
import { NavMain } from "@/components/dashboard/nav-main"
import { Header } from "@/components/dashboard/header"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar"
import { useUser } from "@/lib/context/user-context"
import { MobileNav } from "./mobile-nav"
import { cn } from "@/lib/utils"

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  side?: "right" | "left" | undefined
}

export function AppSidebar({ side, ...props }: AppSidebarProps) {
  // Read the signed-in user and permissions for the dashboard navigation.
  const { user, permissions } = useUser()
  const locale = useLocale()
  const dir = locale === "ar" ? "rtl" : "ltr"

  const { isMobile } = useSidebar()

  if (!user) return null

  // Phones get the bottom bar and sheet instead of a side drawer.
  if (isMobile) return <MobileNav />

  // Header stays fixed at the top; only the navigation scrolls.
  return (
    <Sidebar collapsible="icon" {...props} side={side} className={cn( dir === "rtl" ? "border-l" : "border-r")}>
      <SidebarHeader className="h-14 shrink-0 justify-center border-b">
        <Header />
      </SidebarHeader>
      <SidebarContent className="min-h-0 overflow-hidden p-0">
        <ScrollArea
          dir={dir}
          className="h-full w-full [&_[data-radix-scroll-area-viewport]]:overscroll-contain [&_[data-slot=scroll-area-viewport]]:overscroll-contain group-data-[collapsible=icon]:[&_[data-radix-scroll-area-scrollbar]]:hidden group-data-[collapsible=icon]:[&_[data-slot=scroll-area-scrollbar]]:hidden"
        >
          <div className="pe-1.5 group-data-[collapsible=icon]:pe-0">
            <NavMain permissions={permissions} />
          </div>
        </ScrollArea>
      </SidebarContent>
    </Sidebar>
  )
}




