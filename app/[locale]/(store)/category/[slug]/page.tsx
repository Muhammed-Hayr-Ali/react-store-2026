/**
 * @file app/[locale]/(store)/category/[slug]/page.tsx
 * @role Legacy singular category route. Keeps old `/category/<slug>` links (and
 * @inputs params: { slug, locale }; searchParams: { page? } — the page number is
 * @outputs A 308 permanent redirect to `/categories/<slug>[?page=N]`.
 *
 *       any external/bookmarked URLs) working by permanently redirecting to the
 *       canonical `/categories/<slug>` flow. No duplicated UI, no divergence.
 *         forwarded so deep links land on the same results page.
 */

import { permanentRedirect } from "next/navigation"

interface LegacyCategoryPageProps {
  params: Promise<{ slug: string; locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

export default async function LegacyCategoryPage({
  params,
  searchParams,
}: LegacyCategoryPageProps) {
  const { slug } = await params
  const { page } = await searchParams

  const rawPage = Array.isArray(page) ? page[0] : page
  const parsed = Number(rawPage)
  const hasPage = Number.isInteger(parsed) && parsed > 1

  permanentRedirect(
    `/categories/${encodeURIComponent(slug)}${hasPage ? `?page=${parsed}` : ""}`
  )
}
