/**
 * @file app/[locale]/(store)/account/layout.tsx
 * @role Layout for the authenticated store account section with sidebar navigation and main content area.
 * @inputs children, params
 * @outputs Rendered JSX.
 */
import type { ReactNode } from "react"
import { redirect } from "next/navigation"

import { AccountSidebar } from "@/components/store/account/account-sidebar"
import { getCurrentUser } from "@/lib/actions/users"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface AccountLayoutProps {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export default async function AccountLayout({
  children,
  params,
}: AccountLayoutProps) {
  const { locale } = await params

  const currentUserResult = await getCurrentUser()
  const currentUser = currentUserResult.success ? currentUserResult.data : null

  if (!currentUser) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr] lg:items-start lg:gap-8">
        <AccountSidebar locale={locale} />
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}
