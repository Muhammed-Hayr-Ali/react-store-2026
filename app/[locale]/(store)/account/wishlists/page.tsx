/**
 * @file app/[locale]/(store)/account/wishlists/page.tsx
 * @role Saved wishlists page displaying the user's wishlists section.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { Suspense } from "react"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { WishlistsSkeleton } from "@/components/store/account/wishlists/wishlists-skeleton"
import { WishlistsSection } from "@/components/store/account/wishlists/wishlists-section"

export async function generateMetadata() {
  const t = await getTranslations("Wishlists")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    noindex: true,
  })
}

export default function WishlistsPage() {
  return (
    <Suspense fallback={<WishlistsSkeleton />}>
      <WishlistsSection />
    </Suspense>
  )
}