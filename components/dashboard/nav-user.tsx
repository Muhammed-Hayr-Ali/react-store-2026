"use client"

import {
  BadgeCheck,
  Bell,
  ChevronsUpDown,
  CreditCard,
  LogOut,
  Sparkles,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { LogoutAlertDialog } from "../shared/logout-alert"
import { useUser } from "@/lib/context/user-context"
import React from "react"

export function NavUser() {
  const t = useTranslations("DashboardSidebar")
  // Use responsive menu placement and read the current dashboard user.
  const { user } = useUser()
  const { isMobile } = useSidebar()
  const isRtl = useLocale() === "ar"
  const [isOpen, setIsOpen] = React.useState(false)

  if (!user) return null

  const userHandle = user.email ? user.email.split("@")[0] : t("NAV_USER")
  const userTag = user.role
    ? `@${userHandle}/${user.role.toUpperCase()}`
    : `@${userHandle}`

  // Render the user menu with the sign-out dialog's own trigger.
  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="h-14 gap-3 rounded-xl border bg-background shadow-xs group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:shadow-none data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <Avatar className="size-9 shrink-0 rounded-full group-data-[collapsible=icon]:size-8">
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback className="rounded-full">
                    {user.name?.charAt(0)}
                  </AvatarFallback>
                </Avatar>

                <div className="flex min-w-0 flex-1 flex-col justify-center text-start group-data-[collapsible=icon]:hidden">
                  <p
                    className="w-full truncate text-xs leading-tight font-semibold text-foreground"
                    title={user.name}
                  >
                    {user.name}
                  </p>

                  <p
                    dir="ltr"
                    className="mt-0.5 w-full truncate font-mono text-[11px] leading-tight text-muted-foreground rtl:text-right"
                    title={userTag}
                  >
                    {userTag}
                  </p>
                </div>
                <ChevronsUpDown className="ms-auto size-4 shrink-0 group-data-[collapsible=icon]:hidden" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              side={isMobile ? "top" : isRtl ? "left" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Sparkles />
                  {t("NAV_UPGRADE")}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <BadgeCheck />
                  {t("NAV_ACCOUNT")}
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CreditCard />
                  {t("NAV_BILLING")}
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Bell />
                  {t("NAV_NOTIFICATIONS")}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setIsOpen(true)}
              >
                <LogOut />
                {t("NAV_LOG_OUT")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <LogoutAlertDialog
        open={isOpen}
        onOpenChange={(open) => open === false && setIsOpen(false)}
      />
    </>
  )
}
