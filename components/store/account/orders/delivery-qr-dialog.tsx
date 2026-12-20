"use client"

/**
 * @file components/store/account/orders/delivery-qr-dialog.tsx
 * @role Customer QR & 6-digit backup code modal/sheet for courier scan upon order delivery, with live status polling.
 * @inputs orderId: string, orderNumber: string, open: boolean, onOpenChange: (open: boolean) => void, onDelivered?: (orderId: string) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  QrCodeIcon,
  ShieldCheckIcon,
} from "lucide-react"

import {
  checkOrderDeliveryStatus,
  getCustomerDeliveryProof,
  type DeliveryProofData,
} from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"

interface DeliveryQrDialogProps {
  orderId: string
  orderNumber: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelivered?: (orderId: string) => void
}

export function DeliveryQrDialog({
  orderId,
  orderNumber,
  open,
  onOpenChange,
  onDelivered,
}: DeliveryQrDialogProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Orders")
  const locale = useLocale()
  const isMobile = useIsMobile()
  const router = useRouter()

  const [proofState, setProofState] = React.useState<{
    orderId: string
    data: DeliveryProofData
  } | null>(null)
  const [confirmedOrderId, setConfirmedOrderId] = React.useState<string | null>(
    null
  )

  const dir = locale === "ar" ? "rtl" : "ltr"
  const proof = proofState?.orderId === orderId ? proofState.data : null
  const isConfirmed = confirmedOrderId === orderId
  const isLoading = open && proof === null && !isConfirmed

  React.useEffect(() => {
    if (!open || proof !== null || isConfirmed) return

    let active = true

    getCustomerDeliveryProof(orderId)
      .then((res) => {
        if (!active) return
        if (!res.success) {
          toast.error(tErrors(getActionErrorKey(res.error)))
          onOpenChange(false)
          return
        }
        setProofState({ orderId, data: res.data })
      })
      .catch(() => {
        if (active) {
          toast.error(tErrors("UNEXPECTED_ERROR"))
          onOpenChange(false)
        }
      })

    return () => {
      active = false
    }
  }, [open, orderId, proof, isConfirmed, onOpenChange, tErrors])

  React.useEffect(() => {
    if (!open || !proof?.token || isConfirmed) return

    let active = true

    const interval = window.setInterval(async () => {
      const check = await checkOrderDeliveryStatus(orderId)
      if (!active) return
      if (check.success && check.data.status === "delivered") {
        setConfirmedOrderId(orderId)
        onDelivered?.(orderId)
        toast.success(t("DELIVERY_CONFIRMED_TOAST"))
        router.refresh()
      }
    }, 3000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [open, proof?.token, isConfirmed, orderId, onDelivered, router, t])

  const confirmUrl = React.useMemo(() => {
    if (!proof?.token || typeof window === "undefined") return ""
    return `${window.location.origin}/${locale}/delivery/confirm?token=${encodeURIComponent(proof.token)}`
  }, [proof?.token, locale])

  const content = (
    <div className="flex flex-col items-center space-y-5 py-2 text-center">
      {isLoading || !proof ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner className="size-7 text-primary" />
        </div>
      ) : isConfirmed ? (
        <div className="flex flex-col items-center space-y-3 py-6">
          <div className="flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2Icon className="size-9" />
          </div>
          <h3 className="text-base font-bold text-foreground">
            {t("DELIVERY_QR_SUCCESS_TITLE")}
          </h3>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {t("DELIVERY_QR_SUCCESS_DESCRIPTION", { orderNumber })}
          </p>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="mt-2 h-9 px-6 text-xs font-medium"
          >
            {t("CLOSE_BUTTON")}
          </Button>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-xs">
            <QRCodeSVG
              value={confirmUrl}
              size={210}
              level="M"
              bgColor="#ffffff"
              fgColor="#09090b"
            />
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-foreground">
              {t("DELIVERY_QR_SCAN_INSTRUCTION")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t("DELIVERY_QR_SECURITY_HINT")}
            </p>
          </div>

          <div className="w-full rounded-xl border border-border/70 bg-muted/40 px-4 py-3">
            <p className="text-[11px] text-muted-foreground">
              {t("DELIVERY_BACKUP_CODE_LABEL")}
            </p>
            <p
              dir="ltr"
              className="mt-1 font-mono text-2xl font-bold tracking-[0.28em] text-foreground select-all"
            >
              {proof.backupCode}
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            <ShieldCheckIcon className="size-3.5 shrink-0" />
            <span>{t("DELIVERY_SINGLE_USE_BADGE")}</span>
          </div>
        </>
      )}
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent dir={dir} ariaLabel={t("CONFIRM_RECEIPT_TITLE")}>
          <BottomSheetHeader className="border-b border-border/60 pb-3 text-start">
            <BottomSheetTitle className="flex items-center gap-2 text-base font-semibold">
              <QrCodeIcon className="size-4 text-primary" />
              <span>
                {t("CONFIRM_RECEIPT_TITLE")} — #{orderNumber}
              </span>
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs">
              {t("CONFIRM_RECEIPT_SUBTITLE")}
            </BottomSheetDescription>
          </BottomSheetHeader>
          <BottomSheetBody className="px-5 py-4">{content}</BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={dir} className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <QrCodeIcon className="size-4 text-primary" />
            <span>
              {t("CONFIRM_RECEIPT_TITLE")} — #{orderNumber}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("CONFIRM_RECEIPT_SUBTITLE")}
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  )
}