/**
 * @file app/[locale]/dashboard/layout.tsx
 * @description Dashboard layout with localized sidebar, top utility toolbar (notifications, quick note, calendar, calculator, purchase order), and auth/permission guards.
 */
import { getLocale } from "next-intl/server"
import { notFound, redirect } from "next/navigation"

import { AppSidebar } from "@/components/dashboard/app-sidebar"
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import DashboardBreadcrumb from "@/components/dashboard/dashboard-breadcrumb"
import {
  CalculatorDialog,
  CalendarPopover,
  NotificationsPopover,
  PurchaseOrderDialog,
  QuickNotePopover,
} from "@/components/dashboard/shared"
import { NavUser } from "@/components/dashboard/nav-user"
import { MobileMenuTrigger } from "@/components/dashboard/mobile-menu-trigger"
import { getCurrentUser } from "@/lib/actions/users"
import { getNotifications } from "@/lib/actions/notifications"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface DashboardLayoutProps {
  children: React.ReactNode
  showCalculator?: boolean
  showCalendar?: boolean
  showQuickNote?: boolean
  showNotifications?: boolean
  showPurchaseOrder?: boolean
}

export default async function DashboardLayout({
  children,
  showCalculator = true,
  showCalendar = true,
  showQuickNote = true,
  showNotifications = true,
  showPurchaseOrder = true,
}: Readonly<DashboardLayoutProps>) {
  const locale = await getLocale()
  const isRtl = ["ar", "fa", "ur", "he"].includes(locale)
  const side = isRtl ? "right" : "left"
  const dir = isRtl ? "rtl" : "ltr"

  const currentUserResult = await getCurrentUser()
  const currentUser = currentUserResult.success ? currentUserResult.data : null

  if (!currentUser) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  // بوابة اللوحة: يكفي أن يملك المستخدم أي صلاحية عرض لإحدى وحدات اللوحة
  const permission = await hasPermission([
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_BRANDS_DASHBOARD,
    PERMISSIONS.VIEW_CATEGORIES_DASHBOARD,
    PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD,
    PERMISSIONS.VIEW_PRODUCTS_DASHBOARD,
    PERMISSIONS.VIEW_WISHLISTS_DASHBOARD,
    PERMISSIONS.VIEW_CARTS_DASHBOARD,
    PERMISSIONS.VIEW_NEWSLETTER_DASHBOARD,
    PERMISSIONS.VIEW_REVIEWS_DASHBOARD,
    PERMISSIONS.VIEW_USERS_DASHBOARD,
    PERMISSIONS.VIEW_ROLES_DASHBOARD,
    PERMISSIONS.VIEW_ORDERS_DASHBOARD,
    PERMISSIONS.VIEW_MEDIA_DASHBOARD,
  ])

  if (!permission) {
    return notFound()
  }

  const notificationsFeed = showNotifications
    ? await getNotifications({ limit: 20 })
    : null
  const initialNotifications = notificationsFeed?.success
    ? notificationsFeed.data.items
    : []
  const initialUnreadNotifications = notificationsFeed?.success
    ? notificationsFeed.data.unreadCount
    : 0

  const hasUtilityActions =
    showNotifications ||
    showQuickNote ||
    showCalendar ||
    showCalculator ||
    showPurchaseOrder

  return (
    <SidebarProvider>
      <AppSidebar side={side} />

      <SidebarInset className="flex min-h-svh w-full min-w-0 flex-col">
        <header
          dir={dir}
          className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-background/95 px-3 backdrop-blur-sm sm:gap-3 sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2">
            <MobileMenuTrigger />
            <div
              aria-hidden
              className="h-4 w-px shrink-0 bg-border/70 md:hidden"
            />
            <SidebarTrigger className="hidden md:inline-flex" />
            <DashboardBreadcrumb />
          </div>

          <div className="ms-auto flex shrink-0 items-center gap-2 sm:gap-2.5">
            {hasUtilityActions && (
              <div className="flex items-center gap-1">
                {showNotifications && (
                  <NotificationsPopover
                    userId={currentUser.id}
                    initialItems={initialNotifications}
                    initialUnreadCount={initialUnreadNotifications}
                  />
                )}
                {showQuickNote && (
                  <div className="hidden md:flex md:items-center">
                    {showNotifications && (
                      <span
                        aria-hidden
                        className="mx-1 h-4 w-px bg-border/60"
                      />
                    )}
                    <QuickNotePopover />
                  </div>
                )}
                {showCalendar && (
                  <div className="hidden md:flex md:items-center">
                    {(showNotifications || showQuickNote) && (
                      <span
                        aria-hidden
                        className="mx-1 h-4 w-px bg-border/60"
                      />
                    )}
                    <CalendarPopover />
                  </div>
                )}
                {showCalculator && (
                  <div className="hidden md:flex md:items-center">
                    {(showNotifications || showQuickNote || showCalendar) && (
                      <span
                        aria-hidden
                        className="mx-1 h-4 w-px bg-border/60"
                      />
                    )}
                    <CalculatorDialog />
                  </div>
                )}
                {showPurchaseOrder && (
                  <div className="hidden md:flex md:items-center">
                    {(showNotifications ||
                      showQuickNote ||
                      showCalendar ||
                      showCalculator) && (
                      <span
                        aria-hidden
                        className="mx-1 h-4 w-px bg-border/60"
                      />
                    )}
                    <PurchaseOrderDialog />
                  </div>
                )}
              </div>
            )}

            <div aria-hidden className="h-4 w-px shrink-0 bg-border/60" />
            <NavUser />
          </div>
        </header>

        <div className="min-w-0 flex-1 px-4 py-4 md:px-6 md:py-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
