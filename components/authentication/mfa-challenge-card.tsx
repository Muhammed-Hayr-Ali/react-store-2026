"use client"

/**
 * @file components/auth/mfa-challenge-card.tsx
 * @role Client card for verifying a 6-digit TOTP code using shadcn InputOTP.
 * @inputs factors: MfaFactorSummary[], redirectTo: string
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import {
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
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { Button } from "@/components/ui/button"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"

interface MfaChallengeCardProps {
  factors: MfaFactorSummary[]
  redirectTo: string
}

export function MfaChallengeCard({
  factors,
  redirectTo,
}: MfaChallengeCardProps) {
  const t = useTranslations("MfaChallenge")
  const tErrors = useTranslations("ActionErrors")
  const router = useRouter()

  const [selectedFactorId, setSelectedFactorId] = React.useState<string>(
    () => factors[0]?.id ?? ""
  )
  const [code, setCode] = React.useState("")
  const [isVerifying, setIsVerifying] = React.useState(false)
  const [isSigningOut, setIsSigningOut] = React.useState(false)

  const submitVerification = React.useCallback(
    async (otpValue: string) => {
      if (!selectedFactorId || isVerifying) return

      const cleanCode = otpValue.replace(/\D/g, "")
      if (cleanCode.length !== 6) {
        toast.error(tErrors("INVALID_OTP_CODE"))
        return
      }

      setIsVerifying(true)
      try {
        const result = await verifyMfaCode({
          factor_id: selectedFactorId,
          code: cleanCode,
        })

        if (!result.success) {
          toast.error(tErrors(getActionErrorKey(result.error)))
          setCode("")
          return
        }

        toast.success(t("VERIFY_SUCCESS"))
        router.replace(redirectTo)
        router.refresh()
      } finally {
        setIsVerifying(false)
      }
    },
    [selectedFactorId, isVerifying, tErrors, t, router, redirectTo]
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
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await signOut()
      router.replace(APP_ROUTES.AUTH.LOGIN)
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <section className="w-full max-w-md rounded-2xl border border-border/70 bg-card p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-foreground">
          <ShieldCheckIcon aria-hidden="true" className="size-6" />
        </div>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-foreground">
          {t("PAGE_TITLE")}
        </h1>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
          {t("PAGE_SUBTITLE")}
        </p>
      </div>

      {/* Factor Selector when multiple authenticators exist */}
      {factors.length > 1 && (
        <div className="mt-6 space-y-2">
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
                  onClick={() => {
                    setSelectedFactorId(factor.id)
                    setCode("")
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start text-xs transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/5 font-medium text-foreground"
                      : "border-border/70 bg-background text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  <KeyRoundIcon aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {factor.friendlyName || t("DEFAULT_FACTOR_NAME")}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="mt-6 space-y-6">
        <div className="flex flex-col items-center space-y-3">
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
                <InputOTPSlot index={0} className="size-10 text-base font-semibold sm:size-11" />
                <InputOTPSlot index={1} className="size-10 text-base font-semibold sm:size-11" />
                <InputOTPSlot index={2} className="size-10 text-base font-semibold sm:size-11" />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} className="size-10 text-base font-semibold sm:size-11" />
                <InputOTPSlot index={4} className="size-10 text-base font-semibold sm:size-11" />
                <InputOTPSlot index={5} className="size-10 text-base font-semibold sm:size-11" />
              </InputOTPGroup>
            </InputOTP>
          </div>
        </div>

        <Button
          type="submit"
          disabled={isVerifying || isSigningOut || code.length !== 6}
          className="h-10 w-full text-xs font-medium"
        >
          {isVerifying && (
            <Loader2Icon aria-hidden="true" className="me-1.5 size-4 animate-spin" />
          )}
          {t("VERIFY_BUTTON")}
        </Button>
      </form>

      <div className="mt-6 border-t border-border/60 pt-4 text-center">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isVerifying || isSigningOut}
          onClick={handleSignOut}
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          {isSigningOut ? (
            <Loader2Icon aria-hidden="true" className="size-3.5 animate-spin" />
          ) : (
            <LogOutIcon aria-hidden="true" className="size-3.5" />
          )}
          <span>{t("SIGN_OUT_BUTTON")}</span>
        </Button>
      </div>
    </section>
  )
}