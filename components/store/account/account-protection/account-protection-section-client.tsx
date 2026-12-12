"use client"

/**
 * @file components/store/account/account-protection/account-protection-section-client.tsx
 * @role Client UI for managing Two-Factor Authentication (TOTP enrollment, verification, and factor removal).
 * @inputs initialStatus: MfaStatusPayload
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useFormatter, useTranslations } from "next-intl"
import {
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  Loader2Icon,
  PlusIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { useRouter } from "@/i18n/navigation"
import {
  enrollTotpFactor,
  unenrollMfaFactor,
  verifyMfaCode,
  type MfaFactorSummary,
  type MfaStatusPayload,
  type MfaTotpEnrollmentData,
} from "@/lib/actions/mfa"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface AccountProtectionSectionClientProps {
  initialStatus: MfaStatusPayload
}

export function AccountProtectionSectionClient({
  initialStatus,
}: AccountProtectionSectionClientProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountProtection")
  const format = useFormatter()
  const router = useRouter()

  const [friendlyName, setFriendlyName] = React.useState("")
  const [enrollment, setEnrollment] =
    React.useState<MfaTotpEnrollmentData | null>(null)
  const [otpCode, setOtpCode] = React.useState("")
  const [copiedSecret, setCopiedSecret] = React.useState(false)

  // حالة التحقق المطلوبة لإزالة عامل موثّق إذا كانت الجلسة على aal1
  const [factorToRemove, setFactorToRemove] =
    React.useState<MfaFactorSummary | null>(null)
  const [stepUpCode, setStepUpCode] = React.useState("")

  const [isEnrolling, setIsEnrolling] = React.useState(false)
  const [isVerifying, setIsVerifying] = React.useState(false)
  const [removingFactorId, setRemovingFactorId] = React.useState<string | null>(
    null
  )

  const verifiedFactors = React.useMemo(
    () => initialStatus.factors.filter((f) => f.status === "verified"),
    [initialStatus.factors]
  )

  const isMfaEnabled = verifiedFactors.length > 0

  const handleStartEnroll = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isEnrolling) return

    setIsEnrolling(true)
    try {
      const result = await enrollTotpFactor({
        friendly_name: friendlyName.trim() || undefined,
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
    if (!enrollment || isVerifying) return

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
      setEnrollment(null)
      setOtpCode("")
      router.refresh()
    } finally {
      setIsVerifying(false)
    }
  }

  const handleCancelEnrollment = async () => {
    if (!enrollment) return
    const pendingId = enrollment.factorId
    setEnrollment(null)
    setOtpCode("")
    await unenrollMfaFactor({ factor_id: pendingId })
    router.refresh()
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

  const executeUnenroll = async (factor: MfaFactorSummary) => {
    setRemovingFactorId(factor.id)
    try {
      const result = await unenrollMfaFactor({ factor_id: factor.id })

      if (!result.success) {
        if (result.error === "AAL2_REQUIRED") {
          setFactorToRemove(factor)
          setStepUpCode("")
          return
        }

        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      toast.success(t("REMOVE_SUCCESS"))
      setFactorToRemove(null)
      setStepUpCode("")
      router.refresh()
    } finally {
      setRemovingFactorId(null)
    }
  }

  const handleConfirmStepUpAndRemove = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!factorToRemove || removingFactorId) return

    const cleanCode = stepUpCode.replace(/\D/g, "")
    if (cleanCode.length !== 6) {
      toast.error(tErrors("INVALID_OTP_CODE"))
      return
    }

    setRemovingFactorId(factorToRemove.id)
    try {
      const verifyResult = await verifyMfaCode({
        factor_id: factorToRemove.id,
        code: cleanCode,
      })

      if (!verifyResult.success) {
        toast.error(tErrors(getActionErrorKey(verifyResult.error)))
        return
      }

      const removeResult = await unenrollMfaFactor({
        factor_id: factorToRemove.id,
      })

      if (!removeResult.success) {
        toast.error(tErrors(getActionErrorKey(removeResult.error)))
        return
      }

      toast.success(t("REMOVE_SUCCESS"))
      setFactorToRemove(null)
      setStepUpCode("")
      router.refresh()
    } finally {
      setRemovingFactorId(null)
    }
  }

  return (
    <div className="flex w-full flex-col gap-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {t("PAGE_TITLE")}
          </h1>
          <p className="text-xs font-medium text-muted-foreground">
            {t("PAGE_SUBTITLE")}
          </p>
        </div>

        <Badge
          variant={isMfaEnabled ? "default" : "secondary"}
          className="gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
        >
          {isMfaEnabled ? (
            <>
              <ShieldCheckIcon aria-hidden="true" className="size-3.5" />
              <span>{t("STATUS_ENABLED")}</span>
            </>
          ) : (
            <>
              <ShieldAlertIcon aria-hidden="true" className="size-3.5" />
              <span>{t("STATUS_DISABLED")}</span>
            </>
          )}
        </Badge>
      </div>

      {/* Two-Factor Authentication Card */}
      <section className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
              <SmartphoneIcon aria-hidden="true" className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                {t("TOTP_TITLE")}
              </h2>
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                {t("TOTP_DESCRIPTION")}
              </p>
            </div>
          </div>
        </div>

        {/* Active Enrollment Setup Flow */}
        {enrollment ? (
          <div className="mt-6 rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5">
            <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
              <div className="mx-auto flex size-44 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-white p-3">
                <img
                  src={enrollment.qrCode}
                  alt={t("QR_CODE_ALT")}
                  className="size-full object-contain"
                />
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">
                    {t("SCAN_QR_TITLE")}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {t("SCAN_QR_DESCRIPTION")}
                  </p>
                </div>

                {/* Manual Secret Key */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">
                    {t("MANUAL_KEY_LABEL")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <code
                      dir="ltr"
                      className="flex-1 truncate rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-xs text-foreground"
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

                {/* 6-Digit Verification Form */}
                <form
                  onSubmit={handleVerifyEnrollment}
                  className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-end"
                >
                  <div className="flex-1 space-y-1.5">
                    <Label htmlFor="mfa-otp-code" className="text-xs">
                      {t("VERIFICATION_CODE_LABEL")}
                    </Label>
                    <Input
                      id="mfa-otp-code"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\D/g, ""))
                      }
                      className="h-9 font-mono tracking-widest"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isVerifying || otpCode.length !== 6}
                      className="h-9 px-4 text-xs"
                    >
                      {isVerifying && (
                        <Loader2Icon className="me-1.5 size-3.5 animate-spin" />
                      )}
                      {t("VERIFY_AND_ENABLE")}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isVerifying}
                      onClick={handleCancelEnrollment}
                      className="h-9 px-3 text-xs"
                    >
                      {t("CANCEL")}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : (
          /* Start New Enrollment Form */
          <form
            onSubmit={handleStartEnroll}
            className="mt-5 flex flex-col gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="mfa-device-name" className="text-xs">
                {t("DEVICE_NAME_LABEL")}
              </Label>
              <Input
                id="mfa-device-name"
                type="text"
                maxLength={80}
                placeholder={t("DEVICE_NAME_PLACEHOLDER")}
                value={friendlyName}
                onChange={(e) => setFriendlyName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={isEnrolling}
              className="h-9 w-fit px-4 text-xs"
            >
              {isEnrolling ? (
                <Loader2Icon className="me-1.5 size-3.5 animate-spin" />
              ) : (
                <PlusIcon className="me-1.5 size-3.5" />
              )}
              {t("SETUP_TOTP_BUTTON")}
            </Button>
          </form>
        )}

        {/* Step-up AAL2 Confirmation Box before Removing Factor */}
        {factorToRemove && (
          <form
            onSubmit={handleConfirmStepUpAndRemove}
            className="mt-5 space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">
                {t("CONFIRM_REMOVE_TITLE")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("CONFIRM_REMOVE_DESCRIPTION", {
                  name: factorToRemove.friendlyName || t("DEFAULT_FACTOR_NAME"),
                })}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={stepUpCode}
                onChange={(e) =>
                  setStepUpCode(e.target.value.replace(/\D/g, ""))
                }
                className="h-9 max-w-44 font-mono tracking-widest"
              />

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={
                    removingFactorId === factorToRemove.id ||
                    stepUpCode.length !== 6
                  }
                  className="h-9 px-4 text-xs"
                >
                  {removingFactorId === factorToRemove.id && (
                    <Loader2Icon className="me-1.5 size-3.5 animate-spin" />
                  )}
                  {t("CONFIRM_REMOVE_BUTTON")}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={removingFactorId === factorToRemove.id}
                  onClick={() => {
                    setFactorToRemove(null)
                    setStepUpCode("")
                  }}
                  className="h-9 px-3 text-xs"
                >
                  {t("CANCEL")}
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Enrolled Factors List */}
        {initialStatus.factors.length > 0 && (
          <div className="mt-6 space-y-2.5 border-t border-border/60 pt-5">
            <h3 className="text-xs font-semibold text-foreground">
              {t("ENROLLED_FACTORS_TITLE")}
            </h3>

            <div className="divide-y divide-border/60 rounded-xl border border-border/70">
              {initialStatus.factors.map((factor) => {
                const isVerified = factor.status === "verified"
                const isDeleting = removingFactorId === factor.id

                return (
                  <div
                    key={factor.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <KeyRoundIcon aria-hidden="true" className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-xs font-medium text-foreground">
                            {factor.friendlyName || t("DEFAULT_FACTOR_NAME")}
                          </p>
                          <Badge
                            variant={isVerified ? "secondary" : "outline"}
                            className="text-[10px] font-normal"
                          >
                            {isVerified
                              ? t("FACTOR_VERIFIED")
                              : t("FACTOR_UNVERIFIED")}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {t("ADDED_ON", {
                            date: format.dateTime(new Date(factor.createdAt), {
                              dateStyle: "medium",
                            }),
                          })}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isDeleting}
                      aria-busy={isDeleting}
                      aria-label={t("REMOVE_FACTOR_ARIA")}
                      onClick={() => executeUnenroll(factor)}
                      className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      {isDeleting ? (
                        <Loader2Icon className="size-4 animate-spin text-destructive" />
                      ) : (
                        <Trash2Icon className="size-4" />
                      )}
                    </Button>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
