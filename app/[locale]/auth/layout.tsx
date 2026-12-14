/**
 * @file app/[locale]/auth/layout.tsx
 * @role Visual shell only: form card beside a brand panel (large screens).
 * Session guards live in each page.
 */

import * as React from "react"

import { AuthVisualPanel } from "@/components/authentication/shared/auth-visual-panel"
import { AppLogo } from "@/components/shared/app-logo"
import { Card } from "@/components/ui/card"
import { Link } from "@/i18n/navigation"
import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 px-4 py-8">
      <div className="grid w-full max-w-105.5 gap-7 lg:max-w-238 lg:grid-cols-[26.375rem_1fr]">
        <Card className="justify-center gap-5 rounded-3xl  shadow-lg shadow-black/5 [--card-spacing:--spacing(4)] lg:[--card-spacing:--spacing(9)]">
          {/* The panel carries the brand on large screens */}
          <Link
            href={APP_ROUTES.HOME}
            className="flex items-center justify-center gap-2 self-center text-lg font-bold text-foreground lg:hidden"
          >
            <AppLogo className="size-7" />
            <span>{APP_CONFIG.NAME}</span>
          </Link>
          {children}
        </Card>

        <AuthVisualPanel />
      </div>
    </main>
  )
}
