/**
 * @file app/[locale]/delivery/confirm/page.tsx
 * @role Courier Proof-of-Delivery confirmation page supporting both scanned QR token and manual 6-digit backup code.
 * @inputs searchParams: Promise<{ token?: string }>
 * @outputs Rendered JSX.
 */

import { getTranslations } from "next-intl/server"

import { getDeliveryOrderByToken } from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { DeliveryConfirmClient } from "@/components/store/delivery/delivery-confirm-client"

interface DeliveryConfirmPageProps {
  searchParams: Promise<{ token?: string }>
}

export default async function DeliveryConfirmPage({
  searchParams,
}: DeliveryConfirmPageProps) {
  const tErrors = await getTranslations("ActionErrors")
  const { token } = await searchParams

  // 1. عند الدخول من زر قائمة الحساب بدون ?token -> يظهر حقل إدخال الرمز اليدوي
  if (!token) {
    return <DeliveryConfirmClient token={null} initialOrder={null} />
  }

  // 2. عند فتح الرابط الممسوح من الباركود (?token=...) -> يتحقق ويعرض تفاصيل الطلب مباشرة
  const result = await getDeliveryOrderByToken(token)

  if (!result.success) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="text-sm font-semibold text-destructive">
          {tErrors(getActionErrorKey(result.error))}
        </p>
      </div>
    )
  }

  return <DeliveryConfirmClient token={token} initialOrder={result.data} />
}