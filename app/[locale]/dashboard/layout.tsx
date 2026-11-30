import { getLocale } from "next-intl/server"

import { AppSidebar } from "@/components/dashboard/app-sidebar"
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import DashboardBreadcrumb from "@/components/dashboard/dashboard-breadcrumb"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { notFound, redirect } from "next/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getLocale()
  const side = locale === "ar" ? "right" : "left"

  const currentUserResult = await getCurrentUser()
  const currentUser = currentUserResult.success ? currentUserResult.data : null

  if (!currentUser) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  // بوابة اللوحة: يكفي أن يملك المستخدم أي صلاحية عرض لإحدى وحدات اللوحة
  // (كانت البوابة مرتبطة بـ view_wishlists_dashboard وهي صلاحية غير مستخدمة).
  const permission = await hasPermission([
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_CATEGORIES_DASHBOARD,
    PERMISSIONS.VIEW_BRANDS_DASHBOARD,
    PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD,
    PERMISSIONS.VIEW_PRODUCTS_DASHBOARD,
    PERMISSIONS.VIEW_REVIEWS_DASHBOARD,
    PERMISSIONS.VIEW_USERS_DASHBOARD,
    PERMISSIONS.VIEW_NEWSLETTER_DASHBOARD,
    PERMISSIONS.VIEW_ROLES_DASHBOARD,
  ])

  if (!permission) {
    return notFound()
  }

  return (
    <SidebarProvider>
      {/* الـ AppSidebar يعالج جلب بياناته وصلاحياته ذاتياً على السيرفر */}
      <AppSidebar side={side} />

      <SidebarInset className="flex min-h-screen w-full flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ms-1" />
            <Separator orientation="vertical" className="me-2 h-4 self-auto" />

            <DashboardBreadcrumb />
          </div>
        </header>

        <main className="flex-1 px-4 py-4 md:px-6 md:py-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
