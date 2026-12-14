/**
 * @file components/store/account/wishlists/wishlists-section.tsx
 * @role Server component that fetches authenticated user's wishlist items and renders WishlistsSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getWishlistProducts } from "@/lib/actions/wishlists/queries/get-wishlist-products"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { WishlistsSectionClient } from "./wishlists-section-client"

export async function WishlistsSection() {
  const result = await getWishlistProducts()

  if (!result.success) {
    if (
      result.error === "AUTH_REQUIRED" ||
      result.error === "PERMISSION_DENIED"
    ) {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = result.error
      ? tErrors(getActionErrorKey(result.error))
      : tErrors("GENERIC_ERROR")

    return (
      <div className="w-full px-2 md:px-6 lg:px-8">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">{message}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return <WishlistsSectionClient items={result.data} />
}