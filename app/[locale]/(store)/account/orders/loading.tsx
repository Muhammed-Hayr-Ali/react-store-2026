/**
 * @file app/[locale]/(store)/account/orders/loading.tsx
 * @role Route-level loading UI for the customer orders page, overriding parent account/loading.tsx.
 */

import { OrdersSkeleton } from "@/components/store/account/orders/orders-skeleton"

export default function AccountOrdersLoading() {
  return <OrdersSkeleton />
}