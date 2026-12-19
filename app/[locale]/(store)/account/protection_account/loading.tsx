/**
 * @file app/[locale]/(store)/account/account-protection/loading.tsx
 * @role Route-level loading UI for the account protection page.
 */

import { ProtectionAccountSkeleton } from "@/components/store/account/protection-account/protection-account-skeleton";


export default function AccountProtectionLoading() {
  return <ProtectionAccountSkeleton />
}