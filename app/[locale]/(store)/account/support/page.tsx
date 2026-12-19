/**
 * @file app/[locale]/(store)/account/support/page.tsx
 * @role Customer support tickets route page inside the account layout.
 * @inputs None (server route).
 * @outputs Rendered JSX.
 */

import { SupportSection } from "@/components/store/account/support/support-section"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

 
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Support")
  return {
    title: t("TITLE"),
    description: t("SUBTITLE"),
  }
}

export default function AccountSupportPage() {
  return <SupportSection />
}