/**
 * @file app/[locale]/(store)/account/orders/page.tsx
 * @role Customer orders route page inside the account layout with streaming Suspense fallback.
 * @inputs None (server route).
 * @outputs Rendered JSX.
 */

import * as React from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { OrdersSection } from "@/components/store/account/orders/orders-section"
import { OrdersSkeleton } from "@/components/store/account/orders/orders-skeleton"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Orders")
  return {
    title: t("TITLE"),
    description: t("SUBTITLE"),
  }
}

export default function AccountOrdersPage() {
  return (
    <React.Suspense fallback={<OrdersSkeleton />}>
      <OrdersSection />
    </React.Suspense>
  )
}