"use client"

/**
 * @file components/store/account/account-protection/remove-factor-dialog.tsx
 * @role Responsive MFA factor removal confirmation with step-up code (AlertDialog on desktop, BottomSheet on mobile).
 * @inputs factor: MfaFactorSummary | null, sessionLevel, onClose
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { useIsMobile } from "@/hooks/use-mobile"
import { useRouter } from "@/i18n/navigation"
import {
  unenrollMfaFactor,
  verifyMfaCode,
  type MfaAssuranceStatus,
  type MfaFactorSummary,
} from "@/lib/actions/mfa"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"

interface ProtectionRemoveFactorDialogProps {
  factor: MfaFactorSummary | null
  sessionLevel: MfaAssuranceStatus["currentLevel"]
  onClose: () => void
}

export function ProtectionRemoveFactorDialog({
  factor,
  sessionLevel,
  onClose,
}: ProtectionRemoveFactorDialogProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AccountProtection")
  const locale = useLocale()
  const isMobile = useIsMobile()
  const router = useRouter()

  const [code, setCode] = React.useState("")
  const [isPending, setIsPending] = React.useState(false)
  // يصبح true إذا رفض الخادم الحذف لأن الجلسة لم تعد على aal2
  const [forceCode, setForceCode] = React.useState(false)

  const dir = locale === "ar" ? "rtl" : "ltr"
  const needsCode =
    factor?.status === "verified" && (forceCode || sessionLevel !== "aal2")

  function close() {
    setCode("")
    setForceCode(false)
    onClose()
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !isPending) close()
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!factor || isPending) return

    setIsPending(true)
    try {
      if (needsCode) {
        const verifyResult = await verifyMfaCode({
          factor_id: factor.id,
          code,
        })

        if (!verifyResult.success) {
          toast.error(tErrors(getActionErrorKey(verifyResult.error)))
          return
        }
      }

      const result = await unenrollMfaFactor({ factor_id: factor.id })

      if (!result.success) {
        if (result.error === "AAL2_REQUIRED") {
          setForceCode(true)
          return
        }

        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      toast.success(t("REMOVE_SUCCESS"))
      close()
      router.refresh()
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsPending(false)
    }
  }

  const name = factor?.friendlyName || t("DEFAULT_FACTOR_NAME")
  const description = needsCode
    ? t("CONFIRM_REMOVE_DESCRIPTION", { name })
    : t("REMOVE_DIALOG_DESCRIPTION", { name })

  const icon = (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
      <Trash2Icon className="size-4" />
    </span>
  )

  const form = (
    <form onSubmit={handleSubmit} className="space-y-4">
      {needsCode && (
        <div className="space-y-1.5">
          <Label htmlFor="mfa-step-up-code" className="text-xs">
            {t("VERIFICATION_CODE_LABEL")}
          </Label>
          <Input
            id="mfa-step-up-code"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            disabled={isPending}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="h-11 text-center font-mono text-lg tracking-[0.4em]"
          />
        </div>
      )}

      <div className="flex gap-2.5 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={close}
          className="h-9 flex-1 text-xs sm:flex-none"
        >
          {t("CANCEL")}
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={isPending || (needsCode && code.length !== 6)}
          className="h-9 flex-1 text-xs sm:flex-none"
        >
          {isPending && <Spinner className="size-3.5" />}
          {t("CONFIRM_REMOVE_BUTTON")}
        </Button>
      </div>
    </form>
  )

  if (isMobile) {
    return (
      <BottomSheet open={factor !== null} onOpenChange={handleOpenChange}>
        <BottomSheetContent dir={dir} ariaLabel={t("CONFIRM_REMOVE_TITLE")}>
          <BottomSheetHeader>
            <div className="flex items-center gap-2.5">
              {icon}
              <BottomSheetTitle>{t("CONFIRM_REMOVE_TITLE")}</BottomSheetTitle>
            </div>
          </BottomSheetHeader>
          <BottomSheetBody className="space-y-4">
            <BottomSheetDescription>{description}</BottomSheetDescription>
            {form}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <AlertDialog open={factor !== null} onOpenChange={handleOpenChange}>
      <AlertDialogContent dir={dir} className="text-start sm:max-w-sm">
        <AlertDialogHeader className="text-start">
          <div className="flex items-center gap-2.5">
            {icon}
            <AlertDialogTitle>{t("CONFIRM_REMOVE_TITLE")}</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="pt-1 text-start text-xs">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {form}
      </AlertDialogContent>
    </AlertDialog>
  )
}
