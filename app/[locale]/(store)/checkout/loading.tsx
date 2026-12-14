/**
 * @file app/[locale]/(store)/checkout/loading.tsx
 * @role Route-level loading skeleton for the checkout page.
 */

import { CheckoutSkeleton } from "@/components/store/checkout/checkout-skeleton"

export default function CheckoutLoading() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <CheckoutSkeleton />
    </div>
  )
}