"use client"

import * as React from "react"
import { useLocale } from "next-intl"
import { NavMain } from "@/components/dashboard/nav-main"
import { StoreSwitcher } from "@/components/dashboard/store-switcher"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { useUser } from "@/lib/context/user-context"
import { MobileNav } from "./mobile-nav"
import { NavUser } from "./nav-user"

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  side?: "right" | "left" | undefined
}

export function AppSidebar({ side, ...props }: AppSidebarProps) {
  // Read the signed-in user and permissions for the dashboard navigation.
  const { user, permissions } = useUser()
  const { isMobile } = useSidebar()
  const locale = useLocale()
  const dir = locale === "ar" ? "rtl" : "ltr"

  if (!user) return null

  // Phones get the bottom bar and sheet instead of a side drawer.
  if (isMobile) return <MobileNav />

  // Header and footer stay fixed; only the navigation between them scrolls.
  return (
    <Sidebar collapsible="icon" {...props} side={side}>
      <SidebarHeader className="shrink-0 border-b">
        <StoreSwitcher />
      </SidebarHeader>
      <SidebarContent className="min-h-0 overflow-hidden p-0 ">
        <ScrollArea
          dir={dir}
          className="h-full w-full overscroll-contain pe-1.5 group-data-[collapsible=icon]:pe-0 group-data-[collapsible=icon]:**:data-radix-scroll-area-scrollbar:hidden"
        >
          <NavMain permissions={permissions} />
        </ScrollArea>
      </SidebarContent>
      <SidebarFooter className="shrink-0 border-t">
        <NavUser />
      </SidebarFooter>
      {/* <SidebarRail /> */}
    </Sidebar>
  )
}