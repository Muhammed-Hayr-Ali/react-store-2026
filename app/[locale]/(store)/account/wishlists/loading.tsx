/**
 * @file app/[locale]/(store)/account/wishlists/loading.tsx
 * @role Route-level loading UI for the wishlists page, overriding parent account/loading.tsx.
 */

import { WishlistsSkeleton } from "@/components/store/account/wishlists/wishlists-skeleton"

export default function WishlistsLoading() {
  return <WishlistsSkeleton />
}