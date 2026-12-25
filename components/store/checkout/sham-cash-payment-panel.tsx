"use client"

/**
 * @file components/store/checkout/sham-cash-payment-panel.tsx
 * @role Sham Cash payment instructions, QR code display, copy/save actions, receipt upload, and confirmation CTA.
 */

import * as React from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  HelpCircleIcon,
  ImagePlusIcon,
  Trash2Icon,
} from "lucide-react"

import { SHAM_CASH_CONFIG } from "@/lib/config/sham-cash"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { StorageImage } from "@/components/shared/storage-image"

const SYP_SYMBOL_AR = "ل.س"
const SYP_SYMBOL_EN = "SYP"

function normalizeSypAmount(amount: number): number {
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0
}

function formatSypNumber(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(normalizeSypAmount(amount))
}

interface ShamCashPaymentPanelProps {
  totalAmount: number
  receiptFile: File | null
  onReceiptFileChange: (file: File | null) => void
  transactionReference: string
  onTransactionReferenceChange: (value: string) => void
  isSubmitting: boolean
  disabled?: boolean
}

export function ShamCashPaymentPanel({
  totalAmount,
  receiptFile,
  onReceiptFileChange,
  transactionReference,
  onTransactionReferenceChange,
  isSubmitting,
  disabled = false,
}: ShamCashPaymentPanelProps) {
  const t = useTranslations("Checkout")
  const locale = useLocale()
  const currencySymbol = locale.startsWith("ar") ? SYP_SYMBOL_AR : SYP_SYMBOL_EN

  const [copiedAmount, setCopiedAmount] = React.useState(false)
  const [copiedCode, setCopiedCode] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const previewUrl = React.useMemo(() => {
    if (!receiptFile) return null
    return URL.createObjectURL(receiptFile)
  }, [receiptFile])

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const normalizedAmount = normalizeSypAmount(totalAmount)
  const formattedFullAmount = `${formatSypNumber(normalizedAmount, locale)} ${currencySymbol}`
  const numericAmountForCopy = String(normalizedAmount)

  async function handleCopyAmount() {
    try {
      await navigator.clipboard.writeText(numericAmountForCopy)
      setCopiedAmount(true)
      toast.success(t("AMOUNT_COPIED"))
      setTimeout(() => setCopiedAmount(false), 2000)
    } catch {
      toast.error(t("COPY_FAILED"))
    }
  }

  async function handleCopyAccountCode() {
    try {
      await navigator.clipboard.writeText(SHAM_CASH_CONFIG.accountCode)
      setCopiedCode(true)
      toast.success(t("ACCOUNT_CODE_COPIED"))
      setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      toast.error(t("COPY_FAILED"))
    }
  }

  function handleDownloadQr() {
    const link = document.createElement("a")
    link.href = SHAM_CASH_CONFIG.qrImagePath
    link.download = "sham-cash-qrcode.png"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    if (!file) return

    const allowed: readonly string[] = SHAM_CASH_CONFIG.acceptedMimeTypes
    if (!allowed.includes(file.type)) {
      toast.error(t("INVALID_RECEIPT_TYPE"))
      event.target.value = ""
      return
    }

    if (file.size > SHAM_CASH_CONFIG.maxReceiptSizeBytes) {
      toast.error(t("RECEIPT_TOO_LARGE"))
      event.target.value = ""
      return
    }

    onReceiptFileChange(file)
  }

  return (
    <div className="space-y-5 pt-3">
      {/* شريط المبلغ المطلوب + زر النسخ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-xs text-muted-foreground">
            {t("REQUIRED_AMOUNT_LABEL")}
          </span>
          <bdi className="text-lg font-bold tracking-tight text-foreground tabular-nums">
            {formattedFullAmount}
          </bdi>
          <span className="text-[11px] text-muted-foreground">
            ({currencySymbol})
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyAmount}
          className="h-8 gap-1.5 bg-background px-3 text-xs font-medium shadow-2xs"
        >
          {copiedAmount ? (
            <CheckIcon className="size-3.5 text-emerald-600" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          <span>{t("COPY_AMOUNT_BUTTON")}</span>
        </Button>
      </div>

      {/* بطاقة رمز QR + خطوات الدفع + بيانات المستلم */}
      <div className="grid grid-cols-1 items-center gap-5 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-5">
        {/* رمز QR */}
        <div className="mx-auto flex size-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white p-2.5 shadow-2xs sm:mx-0 sm:size-40">
          <StorageImage
            src={SHAM_CASH_CONFIG.qrImagePath}
            alt="Sham Cash QR Code"
            width={160}
            height={160}
            nativeImg
            unoptimized
            className="size-full object-contain"
          />
        </div>

        {/* الخطوات وبيانات الحساب */}
        <div className="min-w-0 space-y-3.5 text-start">
          <ol className="space-y-1.5 text-xs leading-relaxed text-foreground">
            <li>1. {t("SHAM_CASH_STEP_1")}</li>
            <li>2. {t("SHAM_CASH_STEP_2")}</li>
            <li>3. {t("SHAM_CASH_STEP_3")}</li>
          </ol>

          <div className="space-y-1 border-t border-border/50 pt-3 text-xs">
            <p className="text-[11px] text-muted-foreground">
              {t("RECIPIENT_ACCOUNT_NAME_LABEL")}
            </p>
            <p dir="ltr" className="text-start font-semibold text-foreground">
              {SHAM_CASH_CONFIG.recipientName}
            </p>
          </div>

          <div className="space-y-1 text-xs">
            <p className="text-[11px] text-muted-foreground">
              {t("ACCOUNT_CODE_LABEL")}
            </p>
            <p
              dir="ltr"
              className="truncate text-start font-mono text-xs font-semibold text-foreground select-all"
            >
              {SHAM_CASH_CONFIG.accountCode}
            </p>
          </div>

          {/* أزرار النسخ والحفظ والمساعدة */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyAccountCode}
              className="h-8 gap-1.5 px-3 text-xs font-medium"
            >
              {copiedCode ? (
                <CheckIcon className="size-3.5 text-emerald-600" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
              <span>{t("COPY_ACCOUNT_CODE_BUTTON")}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadQr}
              className="h-8 gap-1.5 px-3 text-xs font-medium"
            >
              <DownloadIcon className="size-3.5" />
              <span>{t("SAVE_QR_BUTTON")}</span>
            </Button>

            <Dialog>
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <HelpCircleIcon className="size-3.5" />
                  <span>{t("HOW_TO_PAY_BUTTON")}</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold">
                    {t("HOW_TO_PAY_TITLE")}
                  </DialogTitle>
                  <DialogDescription className="text-xs">
                    {t("HOW_TO_PAY_SUBTITLE")}
                  </DialogDescription>
                </DialogHeader>
                <ol className="space-y-2.5 text-xs leading-relaxed text-foreground">
                  <li>1. {t("HOW_TO_PAY_GUIDE_1")}</li>
                  <li>2. {t("HOW_TO_PAY_GUIDE_2")}</li>
                  <li>3. {t("HOW_TO_PAY_GUIDE_3")}</li>
                  <li>4. {t("HOW_TO_PAY_GUIDE_4")}</li>
                </ol>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* رفع صورة وصل التحويل */}
      <div className="space-y-2">
        <Label htmlFor="sham-cash-receipt" className="text-xs font-medium">
          {t("RECEIPT_UPLOAD_LABEL")}{" "}
          <span className="text-destructive">*</span>
        </Label>

        <input
          ref={fileInputRef}
          id="sham-cash-receipt"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isSubmitting || disabled}
          onChange={handleFileChange}
          className="sr-only"
        />

        {!receiptFile ? (
          <button
            type="button"
            disabled={isSubmitting || disabled}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 py-3.5 text-start transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <ImagePlusIcon className="size-4 shrink-0 text-primary" />
              <span>{t("RECEIPT_CHOOSE_PLACEHOLDER")}</span>
            </div>
            <span className="shrink-0 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground shadow-2xs">
              {t("CHOOSE_FILE_BUTTON")}
            </span>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-600/30 bg-emerald-500/5 p-3">
            <div className="flex min-w-0 items-center gap-3">
              {previewUrl && (
                <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-background">
                  <StorageImage
                    src={previewUrl}
                    alt={receiptFile.name}
                    width={48}
                    height={48}
                    nativeImg
                    unoptimized
                    className="size-full object-cover"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {receiptFile.name}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {(receiptFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-2.5 text-xs"
              >
                {t("CHANGE_FILE_BUTTON")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={isSubmitting}
                aria-label={t("REMOVE_FILE_ARIA")}
                onClick={() => {
                  onReceiptFileChange(null)
                  if (fileInputRef.current) fileInputRef.current.value = ""
                }}
                className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2Icon className="size-3.5" />
              </Button>
            </div>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground">
          {t("RECEIPT_UPLOAD_HINT")}
        </p>
      </div>

      {/* رقم العملية (اختياري) */}
      <div className="space-y-2">
        <Label
          htmlFor="sham-cash-reference"
          className="text-xs font-medium text-foreground"
        >
          {t("TRANSACTION_REFERENCE_LABEL")}
        </Label>
        <Input
          id="sham-cash-reference"
          type="text"
          dir="ltr"
          disabled={isSubmitting || disabled}
          value={transactionReference}
          onChange={(e) => onTransactionReferenceChange(e.target.value)}
          placeholder={t("TRANSACTION_REFERENCE_PLACEHOLDER")}
          className="h-10 text-start font-mono text-xs"
        />
        <p className="text-[11px] text-muted-foreground">
          {t("VERIFICATION_NOTICE")}
        </p>
      </div>

      {/* زر تأكيد الطلب */}
      <div className="pt-1">
        <Button
          type="submit"
          disabled={isSubmitting || disabled || !receiptFile}
          className="h-10 w-full px-6 text-xs font-semibold sm:w-fit"
        >
          {isSubmitting && <Spinner className="size-3.5" />}
          <span>{t("CONFIRM_SHAM_CASH_ORDER_BUTTON")}</span>
        </Button>
      </div>
    </div>
  )
}
