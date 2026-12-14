/**
 * @file app/[locale]/(store)/account/page.tsx
 * @role Store account profile page.
 * @inputs None.
 * @outputs Rendered JSX.
 */

import { getTranslations } from "next-intl/server"
import { AccountSection } from "@/components/store/account/account/account-section"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

// دالة لتوليد الميتا داتا الخاصة بصفحة الحساب
export async function generateMetadata() {
  const t = await getTranslations("Account")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("title"),
    description: t("description"),
    noindex: true, // صفحات الحساب الشخصي لا تحتاج لأرشفة محركات البحث
  })
}

export default function AccountPage() {
  return <AccountSection />
}
