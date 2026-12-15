"use client"

/**
 * @file components/store/delivery/delivery-confirm-client.tsx
 * @role Interactive courier handover confirmation screen supporting QR token or manual 6-digit backup code entry.
 * @inputs token: string | null, initialOrder: (DeliveryOrderPreview & { token?: string }) | null
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  HomeIcon,
  KeyRoundIcon,
  LockIcon,
  MapPinIcon,
  PackageCheckIcon,
  PhoneIcon,
  ShieldCheckIcon,
  UserIcon,
} from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import {
  confirmDeliveryByToken,
  getDeliveryOrderByBackupCode,
  type DeliveryOrderPreview,
} from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"

type HandoverOrder = DeliveryOrderPreview & { token?: string }

interface DeliveryConfirmClientProps {
  token: string | null
  initialOrder: HandoverOrder | null
}

export function DeliveryConfirmClient({
  token,
  initialOrder,
}: DeliveryConfirmClientProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Orders")
  const locale = useLocale()
  const { user, hasPermission } = useUser()

  const canUpdateOrder =
    hasPermission(PERMISSIONS.UPDATE_ORDER) ||
    hasPermission(PERMISSIONS.MANAGE_ORDERS)

  const [orderPreview, setOrderPreview] = React.useState<HandoverOrder | null>(
    initialOrder
  )
  const [backupCode, setBackupCode] = React.useState("")
  const [isLookupLoading, setIsLookupLoading] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isDelivered, setIsDelivered] = React.useState(
    initialOrder?.status === "delivered"
  )

  const separator = locale === "ar" ? "، " : ", "

  async function handleLookupByCode(e: React.FormEvent) {
    e.preventDefault()
    if (!canUpdateOrder || isLookupLoading) return

    const cleanCode = backupCode.trim()
    if (cleanCode.length !== 6) return

    setIsLookupLoading(true)
    try {
      const result = await getDeliveryOrderByBackupCode(cleanCode)
      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }
      setOrderPreview(result.data)
      setIsDelivered(result.data.status === "delivered")
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsLookupLoading(false)
    }
  }

  async function handleConfirmHandover() {
    if (!canUpdateOrder || isSubmitting || isDelivered || !orderPreview) return

    const activeToken = token ?? orderPreview.token
    if (!activeToken) return

    setIsSubmitting(true)
    try {
      const result = await confirmDeliveryByToken({
        token: activeToken,
        backupCode: token ? undefined : backupCode.trim(),
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setIsDelivered(true)
      toast.success(t("DELIVERY_CONFIRMED_TOAST"))
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const addressLine = orderPreview
    ? [orderPreview.city, orderPreview.area, orderPreview.streetAddress]
        .filter(Boolean)
        .join(separator)
    : ""

  const backHomeButton = (
    <Button
      asChild
      type="button"
      variant="outline"
      className="h-10 w-full gap-2 text-xs font-medium"
    >
      <Link href={APP_ROUTES.HOME}>
        <HomeIcon className="size-4" />
        <span>{t("BACK_TO_HOME_BUTTON")}</span>
      </Link>
    </Button>
  )

  return (
    <div className="mx-auto flex min-h-[75dvh] max-w-md flex-col justify-center px-4 py-8">
      <div className="space-y-5 rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <PackageCheckIcon className="size-7" />
          </div>
          <h1 className="mt-3 text-base font-bold text-foreground">
            {t("COURIER_HANDOVER_TITLE")}
          </h1>
          {orderPreview && (
            <p
              dir="ltr"
              className="mt-1 font-mono text-sm font-semibold text-primary"
            >
              #{orderPreview.orderNumber}
            </p>
          )}
        </div>

        {!user || !canUpdateOrder ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center text-amber-800 dark:text-amber-300">
              <LockIcon className="size-6" />
              <p className="mt-1.5 text-xs font-semibold">
                {t("DELIVERY_UNAUTHORIZED_TITLE")}
              </p>
              <p className="mt-0.5 text-[11px] opacity-90">
                {t("DELIVERY_UNAUTHORIZED_DESC")}
              </p>
            </div>
            {backHomeButton}
          </div>
        ) : !orderPreview ? (
          <form onSubmit={handleLookupByCode} className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="courier-backup-code"
                className="flex items-center gap-1.5 text-xs font-medium"
              >
                <KeyRoundIcon className="size-3.5 text-primary" />
                <span>{t("DELIVERY_ENTER_BACKUP_CODE_LABEL")}</span>
              </Label>
              <Input
                id="courier-backup-code"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={backupCode}
                onChange={(e) =>
                  setBackupCode(e.target.value.replace(/\D/g, ""))
                }
                className="h-12 text-center font-mono text-xl font-bold tracking-[0.28em]"
              />
            </div>

            <Button
              type="submit"
              disabled={isLookupLoading || backupCode.trim().length !== 6}
              className="h-10 w-full text-xs font-semibold"
            >
              {isLookupLoading ? (
                <Spinner className="size-4" />
              ) : (
                <span>{t("DELIVERY_LOOKUP_CODE_BUTTON")}</span>
              )}
            </Button>

            {backHomeButton}
          </form>
        ) : (
          <>
            <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-foreground">
                  <UserIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="font-semibold">
                    {orderPreview.customerName}
                  </span>
                </div>

                <a
                  href={`tel:${orderPreview.customerPhone}`}
                  dir="ltr"
                  className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background px-2 py-1 font-mono text-[11px] font-medium text-foreground hover:bg-muted"
                >
                  <PhoneIcon className="size-3 text-primary" />
                  {formatPhoneDisplay(orderPreview.customerPhone)}
                </a>
              </div>

              <div className="flex items-start gap-2 text-muted-foreground">
                <MapPinIcon className="mt-0.5 size-4 shrink-0" />
                <span className="leading-relaxed">{addressLine}</span>
              </div>

              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <span className="text-muted-foreground">{t("TOTAL_LABEL")}</span>
                <bdi className="text-sm font-bold text-foreground tabular-nums">
                  {formatOrderAmount(
                    orderPreview.totalAmount,
                    orderPreview.currencyCode,
                    locale
                  )}
                </bdi>
              </div>
            </div>

            {isDelivered ? (
              <div className="space-y-4">
                <div className="flex flex-col items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2Icon className="size-7" />
                  <p className="mt-1.5 text-sm font-bold">
                    {t("DELIVERY_ALREADY_COMPLETED_TITLE")}
                  </p>
                  <p className="mt-0.5 text-xs opacity-90">
                    {t("DELIVERY_ALREADY_COMPLETED_DESC")}
                  </p>
                </div>
                {backHomeButton}
              </div>
            ) : orderPreview.status !== "shipped" ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center text-xs font-medium text-destructive">
                  {t("DELIVERY_ORDER_NOT_SHIPPED")}
                </div>
                {backHomeButton}
              </div>
            ) : (
              <div className="space-y-2.5">
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmHandover}
                  className="h-11 w-full gap-2 text-sm font-semibold"
                >
                  {isSubmitting ? (
                    <Spinner className="size-4" />
                  ) : (
                    <ShieldCheckIcon className="size-4" />
                  )}
                  <span>{t("COURIER_CONFIRM_BUTTON")}</span>
                </Button>

                {backHomeButton}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}