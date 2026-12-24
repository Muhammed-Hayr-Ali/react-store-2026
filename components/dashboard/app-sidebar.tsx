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
    <Sidebar collapsible="icon" {...props} side={side}>
      <SidebarHeader className="h-14 shrink-0 justify-center border-b">
        <Header />
      </SidebarHeader>
<SidebarContent className="min-h-0 overflow-hidden p-0">
  <div
    dir={dir}
    data-slot="scroll-area-viewport"
    className="h-full w-full overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] group-data-[collapsible=icon]:[scrollbar-width:none]"
  >
    <NavMain permissions={permissions} />
  </div>
</SidebarContent>
    </Sidebar>
  )
}
