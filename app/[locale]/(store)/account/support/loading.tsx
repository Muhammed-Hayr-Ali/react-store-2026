/**
 * @file app/[locale]/(store)/account/support/loading.tsx
 * @role Route-level loading UI for the customer support tickets page, overriding parent account/loading.tsx.
 */

import { SupportSkeleton } from "@/components/store/account/support/support-skeleton"

export default function AccountSupportLoading() {
  return <SupportSkeleton />
}