/**
 * @file components/shared/logout-alert-dialog.tsx
 * @role Unified BottomSheet confirmation dialog for signing out across mobile and desktop.
 * @inputs children (trigger element), onSuccess
 * @outputs Rendered JSX.
 */
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { AlertCircleIcon, LogOutIcon, XIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signOut } from "@/lib/actions/authentication/mutations/sign-out"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface LogoutAlertDialogProps {
  children: React.ReactElement
  onSuccess?: () => void
}

export function LogoutAlertDialog({
  children,
  onSuccess,
}: LogoutAlertDialogProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("LogoutDialog")
  const router = useRouter()

  const [open, setOpen] = React.useState(false)
  const [isPending, setIsPending] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    setOpen(nextOpen)
    if (nextOpen) {
      setErrorMessage(null)
    }
  }

  const handleLogout = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault()
    if (isPending) return

    setIsPending(true)
    setErrorMessage(null)

    try {
      const result = await signOut()

      if (!result.success) {
        setErrorMessage(
          result.error
            ? tErrors(getActionErrorKey(result.error))
            : tErrors("GENERIC_ERROR")
        )
        setIsPending(false)
        return
      }

      setOpen(false)
      router.refresh()
      router.replace(APP_ROUTES.HOME)
      onSuccess?.()
    } catch {
      setErrorMessage(tErrors("GENERIC_ERROR"))
      setIsPending(false)
    }
  }

  return (
    <BottomSheet open={open} onOpenChange={handleOpenChange}>
      <BottomSheetTrigger asChild>{children}</BottomSheetTrigger>
      <BottomSheetContent ariaLabel={t("TITLE")} className="sm:max-w-sm">
        <BottomSheetHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <LogOutIcon className="size-4" />
            </span>
            <BottomSheetTitle>{t("TITLE")}</BottomSheetTitle>
          </div>
        </BottomSheetHeader>

        <BottomSheetBody className="space-y-3">
          <BottomSheetDescription>{t("DESCRIPTION")}</BottomSheetDescription>

          {errorMessage && (
            <Alert
              variant="destructive"
              className="relative border-0 pe-9 text-start shadow-none"
            >
              <AlertCircleIcon className="size-4 shrink-0" />
              <AlertDescription className="text-destructive-foreground/90 text-xs">
                {errorMessage}
              </AlertDescription>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="absolute inset-e-3 top-1.5 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
              >
                <XIcon className="size-4" />
                <span className="sr-only">{t("DISMISS_ALERT_SR")}</span>
              </button>
            </Alert>
          )}
        </BottomSheetBody>

        <BottomSheetFooter>
          <div className="flex w-full items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
              className="h-9 flex-1 bg-background"
            >
              {t("CANCEL")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleLogout}
              className="h-9 flex-1"
            >
              {isPending ? (
                <>
                  <Spinner className="me-2" />
                  <span>{t("CONFIRMING")}</span>
                </>
              ) : (
                <span>{t("CONFIRM")}</span>
              )}
            </Button>
          </div>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  )
}
