/**
 * @file app/[locale]/(store)/account/loading.tsx
 * @role Route-level loading UI for the account page.
 */
import { AccountSkeleton } from "@/components/store/account/account/account-skeleton"

export default function AccountLoading() {
  return <AccountSkeleton />
}
