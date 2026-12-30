/**
 * @file app/[locale]/(store)/checkout/page.tsx
 * @role Store checkout route page fetching verified cart summary, user addresses, and credit status.
 */

import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getCheckoutSummary } from "@/lib/actions/checkout"
import { getCustomerCreditStatus } from "@/lib/actions/checkout/queries/customer-credit-status"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckoutSection } from "@/components/store/checkout/checkout-section"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Checkout")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/checkout",
    noindex: true,
  })
}

export default async function CheckoutPage() {
  const [result, creditResult] = await Promise.all([
    getCheckoutSummary(),
    getCustomerCreditStatus(),
  ])

  if (!result.success) {
    if (
      result.error === "AUTH_REQUIRED" ||
      result.error === "PERMISSION_DENIED"
    ) {
      redirect(`${APP_ROUTES.AUTH.LOGIN}?next=${APP_ROUTES.CHECKOUT}`)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = tErrors(getActionErrorKey(result.error))

    return (
      <div className="container mx-auto max-w-5xl px-4 py-8">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">{message}</AlertDescription>
        </Alert>
      </div>
    )
  }

  const creditStatus = creditResult.success ? creditResult.data : null

  return (
    <div className="container mx-auto max-w-6xl py-6 sm:py-8">
      <CheckoutSection
        initialSummary={result.data}
        creditStatus={creditStatus}
      />
    </div>
  )
}

// ```[cite: 8]

// ### نقطة أمان مهمة في السيرفر (`checkoutFromCart`)
// الواجهة الآن تعكس الشحن المجاني فوراً، لكن يفضّل أيضاً التحقق من `getCustomerCreditStatus()` داخل `checkoutFromCart` على السيرفر عند احتساب `delivery_fee` النهائي حتى لا يُعتمد على الواجهة فقط في الطلبات الفعلية.
