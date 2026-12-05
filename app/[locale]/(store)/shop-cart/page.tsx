/**
 * @file app/[locale]/(store)/shop-cart/page.tsx
 * @role Store cart page displaying empty state or cart contents using clean structure.
 * @inputs params
 * @outputs Rendered JSX.
 */

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getTranslations } from "next-intl/server"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ShoppingCartIcon } from "lucide-react"
import { CartView } from "@/components/store/cart/cart-view"

// دالة لتوليد الميتا داتا الخاصة بصفحة العربة
export async function generateMetadata() {
  const t = await getTranslations("Cart")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("title"),
    description: t("description"),
    noindex: true, // صفحة عربة التسوق لا تحتاج لأرشفة محركات البحث
  })
}

export default async function CartPage() {
  return <CartView />
}
