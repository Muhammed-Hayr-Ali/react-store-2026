"use client"

import { usePathname } from "next/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { SIDEBAR_CONFIG } from "./sidebar-config"

// Permission-filtered entries and active-route matching, shared by desktop and mobile.
export function useNavItems(permissions: string[] = []) {
  const pathname = usePathname()

  const can = (required?: string) => !required || permissions.includes(required)

  const items = SIDEBAR_CONFIG.MAV_MAIN.filter((item) =>
    can(item.requiredPermission)
  )
    .map((item) =>
      item.items
        ? {
            ...item,
            items: item.items.filter((sub) => can(sub.requiredPermission)),
          }
        : item
    )
    .filter((item) => !item.items || item.items.length > 0)

  // Remove the locale segment before comparing routes.
  const segments = pathname.split("/").filter(Boolean)
  const path =
    segments[0]?.length === 2 ? `/${segments.slice(1).join("/")}` : pathname

  const isActivePath = (url: string) =>
    url === APP_ROUTES.DASHBOARD.OVERVIEW
      ? path === url
      : path === url || path.startsWith(`${url}/`)

  return { items, isActivePath }
}
