/**
 * @file app/[locale]/(store)/account/addresses/loading.tsx
 * @role Route-level loading UI for the saved addresses page, overriding parent account/loading.tsx.
 */

import { AddressesSkeleton } from "@/components/store/account/addresses/addresses-skeleton"

export default function AddressesLoading() {
  return <AddressesSkeleton />
}