/**
 * @file app/[locale]/pos/page.tsx
 * @outputs Rendered JSX.
 *
 * Point of Sale page. Requires the MANAGE_POS permission.
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"
import { getAllCategories } from "@/lib/actions/pos/queries/get-all-categories"
import { getAllProducts } from "@/lib/actions/pos/queries/get-all-products"
import { I18N_NAMESPACE } from "@/components/pos/pos-screen/logic"
import POSScreen from "@/components/pos/pos-screen/pos-screen"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations(I18N_NAMESPACE)

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/pos",
    noindex: true,
  })
}

export default async function PosPage() {
  const canView = await hasPermission(PERMISSIONS.MANAGE_POS)
  if (!canView) {
    notFound()
  }

  const [categoriesResult, productsResult] = await Promise.all([
    getAllCategories(),
    getAllProducts(),
  ])

  return (
    <POSScreen
      categoriesResult={categoriesResult}
      productsResult={productsResult}
    />
  )
}