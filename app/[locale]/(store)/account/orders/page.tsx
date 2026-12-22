/**
 * @file app/[locale]/(store)/account/orders/page.tsx
 * @role Customer orders route page inside the account layout.
 * @inputs None (server route).
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { OrdersSection } from "@/components/store/account/orders/orders-section"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Orders")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/account/orders",
    noindex: true,
  })
}

export default function AccountOrdersPage() {
  return <OrdersSection />
}
