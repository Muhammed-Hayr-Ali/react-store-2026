"use client"

/**
 * @file components/store/account/account-protection/protection-account-section-client.tsx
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
import { IconInput } from "@/components/ui/icon-input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { ProtectionRemoveFactorDialog } from "./protection-remove-factor-dialog"

interface ProtectionAccountSectionClientProps {
  initialStatus: MfaStatusPayload
}

export function ProtectionAccountSectionClient({
  initialStatus,
}: ProtectionAccountSectionClientProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountProtection")
  const format = useFormatter()
  const router = useRouter()

  const [friendlyName, setFriendlyName] = React.useState("")
  const [enrollment, setEnrollment] =
    React.useState<MfaTotpEnrollmentData | null>(null)
  const [otpCode, setOtpCode] = React.useState("")
  const [copiedSecret, setCopiedSecret] = React.useState(false)

  const [factorToRemove, setFactorToRemove] =
    React.useState<MfaFactorSummary | null>(null)

  const [isEnrolling, setIsEnrolling] = React.useState(false)
  const [isVerifying, setIsVerifying] = React.useState(false)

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
    const result = await unenrollMfaFactor({ factor_id: pendingId })
    if (!result.success) {
      toast.error(tErrors(getActionErrorKey(result.error)))
    }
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

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground">{t("SUBTITLE")}</p>
        </div>
        <Badge
          variant="outline"
          className={`h-9 w-fit gap-1.5 rounded-full px-4 py-1 text-xs font-medium ${
            isMfaEnabled
              ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
              : "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          }`}
        >
          {isMfaEnabled ? (
            <ShieldCheckIcon aria-hidden="true" className="size-3.5" />
          ) : (
            <ShieldAlertIcon aria-hidden="true" className="size-3.5" />
          )}
          <span>{t(isMfaEnabled ? "STATUS_ENABLED" : "STATUS_DISABLED")}</span>
        </Badge>
      </div>

      {/* Two-Factor Authentication Card */}
      <section
        className={`overflow-hidden rounded-2xl border bg-card ${
          isMfaEnabled ? "border-primary/40" : "border-border/70"
        }`}
      >
        <div className="flex items-start gap-3 p-5">
          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
              isMfaEnabled
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <SmartphoneIcon aria-hidden="true" className="size-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm font-semibold text-foreground">
              {t("TOTP_TITLE")}
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
              {t("TOTP_DESCRIPTION")}
            </p>
          </div>
        </div>

        {/* Enrolled Factors List */}
        {initialStatus.factors.length > 0 && (
          <div className="space-y-2.5 border-t border-border/60 p-5">
            <h3 className="text-xs font-semibold text-foreground">
              {t("ENROLLED_FACTORS_TITLE")}
            </h3>

            <ul className="divide-y divide-border/60 rounded-xl border border-border/70">
              {initialStatus.factors.map((factor) => {
                const isVerified = factor.status === "verified"

                return (
                  <li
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
                      aria-label={t("REMOVE_FACTOR_ARIA")}
                      onClick={() => setFactorToRemove(factor)}
                      className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* Active Enrollment Setup Flow */}
        {enrollment ? (
          <div className="grid gap-6 border-t border-border/60 bg-muted/30 p-5 md:grid-cols-[auto_1fr] md:items-start">
            <div className="mx-auto flex size-44 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-white p-3">
              <img
                src={enrollment.qrCode}
                alt={t("QR_CODE_ALT")}
                className="size-full object-contain"
              />
            </div>

            <div className="min-w-0 space-y-5">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {t("SCAN_QR_TITLE")}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t("SCAN_QR_DESCRIPTION")}
                </p>
              </div>

              {/* Manual Secret Key */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("MANUAL_KEY_LABEL")}
                </Label>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="min-w-0 flex-1 rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-xs break-all text-foreground"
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
              <form onSubmit={handleVerifyEnrollment} className="space-y-3">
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
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    className="h-11 max-w-56 text-center font-mono text-lg tracking-[0.4em]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isVerifying || otpCode.length !== 6}
                    className="h-9 min-w-36 px-6 text-xs font-medium shadow-xs"
                  >
                    {isVerifying && <Spinner className="size-3.5" />}
                    <span>{t("VERIFY_AND_ENABLE")}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isVerifying}
                    onClick={handleCancelEnrollment}
                    className="h-9 px-4 text-xs font-medium"
                  >
                    {t("CANCEL")}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          /* Start New Enrollment Form */
          <form
            onSubmit={handleStartEnroll}
            className="flex flex-col gap-3 border-t border-border/60 bg-muted/30 p-5 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="mfa-device-name" className="text-xs">
                {t("DEVICE_NAME_LABEL")}
              </Label>
              <IconInput
                id="mfa-device-name"
                type="text"
                maxLength={80}
                placeholder={t("DEVICE_NAME_PLACEHOLDER")}
                value={friendlyName}
                onChange={(e) => setFriendlyName(e.target.value)}
                className="h-9 w-full bg-background text-xs"
                prefixIcon={
                  <SmartphoneIcon className="size-4 text-muted-foreground" />
                }
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={isEnrolling}
              className="h-9 w-full px-4 text-xs font-medium shadow-xs sm:w-fit sm:min-w-36 sm:px-6"
            >
              {isEnrolling ? (
                <Spinner className="size-3.5" />
              ) : (
                <PlusIcon className="size-3.5" />
              )}
              <span>{t("SETUP_TOTP_BUTTON")}</span>
            </Button>
          </form>
        )}
      </section>

      <ProtectionRemoveFactorDialog
        factor={factorToRemove}
        sessionLevel={initialStatus.assurance.currentLevel}
        onClose={() => setFactorToRemove(null)}
      />
    </div>
  )
}