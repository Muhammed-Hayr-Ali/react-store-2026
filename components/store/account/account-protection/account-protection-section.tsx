/**
 * @file components/store/account/account-protection/account-protection-section.tsx
 * @role Server component that fetches the user's MFA status and renders AccountProtectionSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getMfaStatus } from "@/lib/actions/mfa"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AccountProtectionSectionClient } from "./account-protection-section-client"

export async function AccountProtectionSection() {
  const result = await getMfaStatus()

  if (!result.success) {
    const errorCode = result.error

    if (
      !errorCode ||
      errorCode === "AUTH_REQUIRED" ||
      errorCode === "PERMISSION_DENIED"
    ) {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = tErrors(getActionErrorKey(errorCode))

    return (
      <Alert variant="destructive" className="w-full">
        <AlertCircleIcon className="size-4 shrink-0" />
        <AlertDescription className="text-xs">{message}</AlertDescription>
      </Alert>
    )
  }

  if (!result.data) {
    redirect(APP_ROUTES.AUTH.LOGIN)
  }

  return <AccountProtectionSectionClient initialStatus={result.data} />
}