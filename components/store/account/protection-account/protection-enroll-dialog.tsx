"use client"

/**
 * @file components/store/account/account-protection/protection-enroll-dialog.tsx
 * @role Dialog for TOTP enrollment with required device name, QR code, secret copy, and 6-digit verification.
 * @inputs open, onOpenChange, onEnrolled
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { CheckIcon, CopyIcon, PlusIcon, SmartphoneIcon } from "lucide-react"
import { toast } from "sonner"

import {
  enrollTotpFactor,
  unenrollMfaFactor,
  verifyMfaCode,
  type MfaTotpEnrollmentData,
} from "@/lib/actions/mfa"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { IconInput } from "@/components/ui/icon-input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { StorageImage } from "@/components/shared/storage-image"

interface ProtectionEnrollDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onEnrolled: () => void
}

export function ProtectionEnrollDialog({
  open,
  onOpenChange,
  onEnrolled,
}: ProtectionEnrollDialogProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountProtection")
  const locale = useLocale()
  const dir = locale === "ar" ? "rtl" : "ltr"

  const [friendlyName, setFriendlyName] = React.useState("")
  const [nameError, setNameError] = React.useState<string | null>(null)
  const [enrollment, setEnrollment] =
    React.useState<MfaTotpEnrollmentData | null>(null)
  const [otpCode, setOtpCode] = React.useState("")
  const [copiedSecret, setCopiedSecret] = React.useState(false)

  const [isEnrolling, setIsEnrolling] = React.useState(false)
  const [isVerifying, setIsVerifying] = React.useState(false)
  const [isCanceling, setIsCanceling] = React.useState(false)

  const isBusy = isEnrolling || isVerifying || isCanceling

  const resetLocalState = React.useCallback(() => {
    setFriendlyName("")
    setNameError(null)
    setEnrollment(null)
    setOtpCode("")
    setCopiedSecret(false)
  }, [])

  const handleClose = React.useCallback(
    async (nextOpen: boolean) => {
      if (nextOpen || isBusy) return

      if (enrollment) {
        const pendingId = enrollment.factorId
        setIsCanceling(true)
        try {
          const result = await unenrollMfaFactor({ factor_id: pendingId })
          if (!result.success) {
            toast.error(tErrors(getActionErrorKey(result.error)))
          }
        } finally {
          setIsCanceling(false)
        }
      }

      resetLocalState()
      onOpenChange(false)
    },
    [enrollment, isBusy, onOpenChange, resetLocalState, tErrors]
  )

  const handleStartEnroll = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isBusy) return

    const trimmedName = friendlyName.trim()
    if (!trimmedName) {
      setNameError(t("DEVICE_NAME_REQUIRED"))
      return
    }

    setNameError(null)
    setIsEnrolling(true)
    try {
      const result = await enrollTotpFactor({
        friendly_name: trimmedName,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      if (!result.data) {
        toast.error(tErrors("UNEXPECTED_ERROR"))
        return
      }

      setEnrollment(result.data)
      setOtpCode("")
      setFriendlyName("")
    } finally {
      setIsEnrolling(false)
    }
  }

  const handleVerifyEnrollment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!enrollment || isBusy) return

    const cleanCode = otpCode.replace(/\D/g, "")
    if (cleanCode.length !== 6) {
      toast.error(tErrors("INVALID_OTP_CODE"))
      return
    }

    setIsVerifying(true)
    try {
      const result = await verifyMfaCode({
        factor_id: enrollment.factorId,
        code: cleanCode,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      toast.success(t("ENROLL_SUCCESS"))
      resetLocalState()
      onOpenChange(false)
      onEnrolled()
    } finally {
      setIsVerifying(false)
    }
  }

  const handleCopySecret = async () => {
    if (!enrollment?.secret) return
    try {
      await navigator.clipboard.writeText(enrollment.secret)
      setCopiedSecret(true)
      toast.success(t("SECRET_COPIED"))
      window.setTimeout(() => setCopiedSecret(false), 2000)
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent dir={dir} className="text-start sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle className="text-sm font-semibold">
            {enrollment ? t("SCAN_QR_TITLE") : t("SETUP_TOTP_BUTTON")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {enrollment ? t("SCAN_QR_DESCRIPTION") : t("TOTP_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        {enrollment ? (
          <div className="space-y-5">
            <div className="mx-auto flex size-44 items-center justify-center overflow-hidden rounded-lg border bg-white p-3">
              <StorageImage
                src={enrollment.qrCode}
                alt={t("QR_CODE_ALT")}
                nativeImg
                unoptimized
                className="size-full object-contain"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("MANUAL_KEY_LABEL")}
              </Label>
              <div className="flex items-center gap-2">
                <code
                  dir="ltr"
                  className="min-w-0 flex-1 rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs break-all text-foreground"
                >
                  {enrollment.secret}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("COPY_SECRET_ARIA")}
                  onClick={handleCopySecret}
                >
                  {copiedSecret ? (
                    <CheckIcon className="size-3.5 text-emerald-600" />
                  ) : (
                    <CopyIcon className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <form onSubmit={handleVerifyEnrollment} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="mfa-otp-code" className="text-xs">
                  {t("VERIFICATION_CODE_LABEL")}
                </Label>
                <Input
                  id="mfa-otp-code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  placeholder="000000"
                  value={otpCode}
                  disabled={isBusy}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, ""))
                  }
                  className="h-10 text-center font-mono text-base tracking-[0.35em]"
                />
              </div>

              <div className="flex gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleClose(false)}
                  className="h-9 flex-1 text-xs font-medium sm:flex-none"
                >
                  {t("CANCEL")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isBusy || otpCode.length !== 6}
                  className="h-9 flex-1 px-5 text-xs font-medium sm:flex-none"
                >
                  {isVerifying && <Spinner className="size-3.5" />}
                  <span>{t("VERIFY_AND_ENABLE")}</span>
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <form onSubmit={handleStartEnroll} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mfa-device-name" className="text-xs">
                {t("DEVICE_NAME_LABEL")}
              </Label>
              <IconInput
                id="mfa-device-name"
                type="text"
                required
                aria-required="true"
                aria-invalid={Boolean(nameError)}
                maxLength={80}
                placeholder={t("DEVICE_NAME_PLACEHOLDER")}
                value={friendlyName}
                disabled={isBusy}
                onChange={(e) => {
                  setFriendlyName(e.target.value)
                  if (nameError) setNameError(null)
                }}
                className="h-9 w-full text-xs"
                prefixIcon={
                  <SmartphoneIcon className="size-4 text-muted-foreground" />
                }
              />
              {nameError && (
                <p className="text-xs text-destructive">{nameError}</p>
              )}
            </div>

            <div className="flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => handleClose(false)}
                className="h-9 flex-1 text-xs font-medium sm:flex-none"
              >
                {t("CANCEL")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isBusy || !friendlyName.trim()}
                className="h-9 flex-1 px-5 text-xs font-medium sm:flex-none"
              >
                {isEnrolling ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <PlusIcon className="size-3.5" />
                )}
                <span>{t("SETUP_TOTP_BUTTON")}</span>
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
