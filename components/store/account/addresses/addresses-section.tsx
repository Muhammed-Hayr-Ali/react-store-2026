/**
 * @file components/store/account/addresses/addresses-section.tsx
 * @role Server component that fetches authenticated user's delivery addresses and renders AddressesSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getUserAddresses } from "@/lib/actions/addresses"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AddressesSectionClient } from "./addresses-section-client"

export async function AddressesSection() {
  const result = await getUserAddresses()

  if (!result.success) {
    if (result.error === "AUTH_REQUIRED") {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = result.error
      ? tErrors(getActionErrorKey(result.error))
      : tErrors("GENERIC_ERROR")

    return (
      <div className="w-full px-4 md:px-6 lg:px-8">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">{message}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return <AddressesSectionClient addresses={result.data} />
}