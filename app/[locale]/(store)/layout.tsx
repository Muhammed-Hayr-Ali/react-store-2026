/**
 * @file app/[locale]/(store)/layout.tsx
 * @role Main storefront layout with sticky top navbar, scrollable content, footer, and responsive spacing.
 * @inputs children
 * @outputs Rendered JSX.
 */

import { Suspense } from "react"

import { cn } from "@/lib/utils"
import { StoreFooter } from "@/components/store/store-footer/store-footer"
import { STORE_CONTAINER } from "@/lib/config/app_config"
import { StoreMfaAal2Guard } from "@/components/store/maf/mfa-aal2-guard"
import { StoreHeaderV2 } from "@/components/store/store-header-v2/store-header-v2"

interface StoreLayoutProps {
  children: React.ReactNode
}

export default function StoreLayout({ children }: StoreLayoutProps) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground antialiased selection:bg-primary/15 selection:text-primary">
      <Suspense fallback={null}>
        <StoreMfaAal2Guard />
      </Suspense>

      {/* 1. رابط تخطي إلى المحتوى الرئيسي للوصولية */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg focus:outline-none"
      >
        Skip To Content
      </a>

      {/* 2. الهيدر بدون أي overflow على الأب ليعمل backdrop-filter بحرية */}
      <StoreHeaderV2 />

      {/* 3. المحتوى الرئيسي */}
      <main
        id="main-content"
        tabIndex={-1}
        className="w-full flex-1 overflow-x-clip outline-none"
      >
        <div
          className={cn(
            STORE_CONTAINER,
            "space-y-8 py-4 md:space-y-12 md:py-6"
          )}
        >
          {children}
        </div>
      </main>

      {/* 4. الفوتر */}
      <div className="overflow-x-clip">
        <StoreFooter />
      </div>
    </div>
  )
}