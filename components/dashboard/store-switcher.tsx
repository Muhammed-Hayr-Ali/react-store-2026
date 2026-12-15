"use client"

import * as React from "react"
import { useTranslations } from "next-intl"

import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { APP_NAME } from "@/lib/config/app_config"
import { AppLogo } from "../shared/app-logo"
import { XIcon } from "lucide-react"

export function StoreSwitcher() {
  const t = useTranslations("DashboardSidebar")
  // Read sidebar state to adapt the store header for mobile and collapsed views.
  const { isMobile, state, setOpenMobile } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile

  // Render the store identity and the mobile sidebar close action.
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex w-full items-center gap-1.5 transition-colors group-data-[collapsible=icon]:justify-center">
          <SidebarMenuButton
            size="lg"
            className="flex-1 gap-3 p-0 text-start transition-opacity group-data-[collapsible=icon]:size-8.5! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:opacity-85"
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <AppLogo className="size-4 shrink-0 text-primary-foreground" />
            </div>

            {!isCollapsed && (
              <div className="flex min-w-0 flex-1 flex-col text-start">
                <span className="truncate text-[15px] font-bold tracking-tight text-foreground">
                  {APP_NAME}
                </span>
                <span className="truncate text-[11px] font-medium text-muted-foreground">
                  {t("STORE_CONSOLE")}
                </span>
              </div>
            )}
          </SidebarMenuButton>

          {isMobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setOpenMobile(false)}
              className="size-10 shrink-0 cursor-pointer rounded-lg hover:bg-muted"
              aria-label={t("CLOSE_SIDEBAR")}
            >
              <XIcon className="size-5" />
            </Button>
          )}
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
