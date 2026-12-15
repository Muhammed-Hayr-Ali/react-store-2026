"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Search } from "lucide-react"
import { NavMain } from "@/components/dashboard/nav-main"
import { StoreSwitcher } from "@/components/dashboard/store-switcher"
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
  const t = useTranslations("DashboardSidebar")
  // Read the signed-in user and permissions for the dashboard navigation.
  const { user, permissions } = useUser()
  const { isMobile, state } = useSidebar()
  const [query, setQuery] = React.useState("")

  if (!user) return null

  // Phones get a bottom bar and sheet instead of a side drawer.
  if (isMobile) return <MobileNav />

  const isCollapsed = state === "collapsed"

  return (
    <Sidebar
      variant="floating"
      collapsible="icon"
      {...props}
      side={side}
      className="[&_[data-sidebar=sidebar]]:overflow-hidden [&_[data-sidebar=sidebar]]:rounded-2xl"
    >
      <SidebarHeader className="shrink-0 gap-3 p-3 group-data-[collapsible=icon]:p-2">
        <StoreSwitcher />
        {!isCollapsed && (
          <label className="flex h-9 items-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring/40">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("SEARCH")}
              aria-label={t("SEARCH")}
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
        )}
      </SidebarHeader>
      <SidebarContent className="min-h-0 overscroll-contain [scrollbar-width:thin] group-data-[collapsible=icon]:overflow-x-hidden group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none]">
        <NavMain
          permissions={permissions}
          query={isCollapsed ? "" : query}
          onNavigate={() => setQuery("")}
        />
      </SidebarContent>
      <SidebarFooter className="shrink-0 p-2">
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
