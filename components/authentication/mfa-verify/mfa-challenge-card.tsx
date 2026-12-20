
/**
 * @file components/authentication/mfa-verify/mfa-challenge-card.tsx
 * @role Client card for verifying a 6-digit TOTP code with unified error handling.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import {
  CircleCheckIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogOutIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { verifyMfaCode, type MfaFactorSummary } from "@/lib/actions/mfa"
import { signOut } from "@/lib/actions/authentication/mutations/sign-out"
import { useAuthErrorTranslator } from "@/lib/hooks/use-auth-error-translator"
import { Button } from "@/components/ui/button"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"

interface MfaChallengeCardProps {
  factors: MfaFactorSummary[]
  redirectTo: string
}

export function MfaChallengeCard({
  factors,
  redirectTo,
}: MfaChallengeCardProps) {
  const t = useTranslations("MfaChallenge")
  const translateAuthError = useAuthErrorTranslator("otp")
  const router = useRouter()

  const [selectedFactorId, setSelectedFactorId] = React.useState<string>(
    () => factors[0]?.id ?? ""
  )
  const [code, setCode] = React.useState("")
  const [isVerifying, setIsVerifying] = React.useState(false)
  const [isRedirecting, setIsRedirecting] = React.useState(false)
  const [isSigningOut, setIsSigningOut] = React.useState(false)

  const submitVerification = React.useCallback(
    async (otpValue: string) => {
      if (!selectedFactorId || isVerifying || isRedirecting) return

      const cleanCode = otpValue.replace(/\D/g, "")
      if (cleanCode.length !== 6) {
        toast.error(translateAuthError("INVALID_OTP_CODE"))
        return
      }

      setIsVerifying(true)
      try {
        const result = await verifyMfaCode({
          factor_id: selectedFactorId,
          code: cleanCode,
        })

        if (!result.success) {
          toast.error(
            translateAuthError(result.error, "INVALID_OR_EXPIRED_OTP")
          )
          setCode("")
          setIsVerifying(false)
          return
        }

        setIsRedirecting(true)
        setIsVerifying(false)
        router.replace(redirectTo)
        router.refresh()
      } catch (error) {
        console.error("MFA verification failed:", error)
        toast.error(translateAuthError("GENERIC_ERROR"))
        setCode("")
        setIsVerifying(false)
      }
    },
    [
      selectedFactorId,
      isVerifying,
      isRedirecting,
      translateAuthError,
      router,
      redirectTo,
    ]
  )

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    await submitVerification(code)
  }

  const handleOtpChange = (nextValue: string) => {
    setCode(nextValue)
    if (nextValue.length === 6) {
      void submitVerification(nextValue)
    }
  }

  const handleSignOut = async () => {
    if (isSigningOut || isRedirecting) return
    setIsSigningOut(true)
    try {
      await signOut()
      router.replace(APP_ROUTES.AUTH.LOGIN)
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  if (isRedirecting) {
    return (
      <>
        <AuthHeader
          icon={<CircleCheckIcon />}
          tone="success"
          title={t("VERIFY_SUCCESS")}
          description={t("REDIRECTING_SUBTITLE")}
        />
        <AuthBody className="flex justify-center pb-2">
          <Loader2Icon
            aria-hidden="true"
            className="size-5 animate-spin text-muted-foreground"
          />
        </AuthBody>
      </>
    )
  }

  return (
    <>
      <AuthHeader
        icon={<ShieldCheckIcon />}
        title={t("PAGE_TITLE")}
        description={t("PAGE_SUBTITLE")}
      />

      <AuthBody className="space-y-5">
        {factors.length > 1 && (
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">
              {t("SELECT_FACTOR_LABEL")}
            </Label>
            <div className="grid grid-cols-1 gap-2">
              {factors.map((factor) => {
                const isSelected = factor.id === selectedFactorId
                return (
                  <button
                    key={factor.id}
                    type="button"
                    disabled={isVerifying || isSigningOut}
                    onClick={() => {
                      setSelectedFactorId(factor.id)
                      setCode("")
                    }}
                    className={`flex items-center gap-2.5 rounded-full border px-4 py-2 text-start text-xs transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5 font-medium text-foreground"
                        : "border-border/70 bg-background text-muted-foreground hover:border-border hover:text-foreground"
                    }`}
                  >
                    <KeyRoundIcon
                      aria-hidden="true"
                      className="size-3.5 shrink-0"
                    />
                    <span className="truncate">
                      {factor.friendlyName || t("DEFAULT_FACTOR_NAME")}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="flex flex-col items-center space-y-2.5 py-1">
            <Label htmlFor="mfa-challenge-otp" className="sr-only">
              {t("CODE_INPUT_LABEL")}
            </Label>

            <div dir="ltr">
              <InputOTP
                id="mfa-challenge-otp"
                maxLength={6}
                pattern={REGEXP_ONLY_DIGITS}
                value={code}
                onChange={handleOtpChange}
                disabled={isVerifying || isSigningOut}
                autoFocus
              >
                <InputOTPGroup>
                  <InputOTPSlot
                    index={0}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                  <InputOTPSlot
                    index={1}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                  <InputOTPSlot
                    index={2}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                </InputOTPGroup>
                <InputOTPSeparator />
                <InputOTPGroup>
                  <InputOTPSlot
                    index={3}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                  <InputOTPSlot
                    index={4}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                  <InputOTPSlot
                    index={5}
                    className="size-9.5 text-sm font-semibold sm:size-10"
                  />
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>

          {isVerifying && (
            <div
              aria-live="polite"
              className="flex items-center justify-center gap-2 text-xs text-muted-foreground"
            >
              <Loader2Icon aria-hidden="true" className="size-3.5 animate-spin" />
              <span>{t("VERIFY_BUTTON")}</span>
            </div>
          )}
        </form>

        <div className="border-t border-border/60 pt-4 text-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isVerifying || isSigningOut}
            onClick={handleSignOut}
            className="h-8 gap-1.5 rounded-full text-xs text-muted-foreground hover:text-foreground"
          >
            {isSigningOut ? (
              <Loader2Icon aria-hidden="true" className="size-3.5 animate-spin" />
            ) : (
              <LogOutIcon aria-hidden="true" className="size-3.5" />
            )}
            <span>{t("SIGN_OUT_BUTTON")}</span>
          </Button>
        </div>
      </AuthBody>
    </>
  )
}

