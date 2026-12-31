/**
 * @file app/[locale]/(store)/account/page.tsx
 * @role Store account profile page.
 * @inputs None.
 * @outputs Rendered JSX.
 */

import { Suspense } from "react"
import { getTranslations } from "next-intl/server"
import { AccountSection } from "@/components/store/account/account/account-section"
import { CreditStatusCard } from "@/components/store/account/account/credit-status-card"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

// دالة لتوليد الميتا داتا الخاصة بصفحة الحساب
export async function generateMetadata() {
  const t = await getTranslations("Account")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("title"),
    description: t("description"),
    path: "/account",
    noindex: true,
  })
}

export default function AccountPage() {
  return (
    <AccountSection
      creditCard={
        <Suspense fallback={null}>
          <CreditStatusCard />
        </Suspense>
      }
    />
  )
}
