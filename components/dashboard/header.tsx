"use client"


import {  useSidebar } from "@/components/ui/sidebar"
import { APP_NAME, APP_VERSION } from "@/lib/config/app_config"
import { AppLogo } from "../shared/app-logo"

export function Header() {
  // Read sidebar state to adapt the store header for mobile and collapsed views.
  const { isMobile, state } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile

  // Render the store identity.
  return (
    <div className="flex items-center space-x-2">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-primary">
        <AppLogo className="size-4 shrink-0 text-background" />
      </div>

      {!isCollapsed && (
        <div className="flex min-w-0 flex-1 flex-col text-start">
          <span className="truncate text-[15px] font-bold tracking-tight text-foreground">
            {APP_NAME}
          </span>
          <span className="truncate font-mono text-[11px] font-medium tracking-wide text-muted-foreground">
            {" "}
            {APP_VERSION}
          </span>
        </div>
      )}
    </div>
  )
}
