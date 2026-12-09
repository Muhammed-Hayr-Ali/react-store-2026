"use client"

/**
 * @file components/shared/logout-alert-dialog.tsx
 * @role Responsive sign-out confirmation dialog (AlertDialog on desktop, BottomSheet on mobile).
 * @inputs children (trigger element), onSuccess
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { AlertCircleIcon, LogOutIcon, XIcon } from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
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
  const locale = useLocale()
  const isMobile = useIsMobile()
  const router = useRouter()

  const [open, setOpen] = React.useState(false)
  const [isPending, setIsPending] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const dir = locale === "ar" ? "rtl" : "ltr"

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

  const errorAlert = errorMessage ? (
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
  ) : null

  const confirmButtonContent = isPending ? (
    <>
      <Spinner className="me-2" />
      <span>{t("CONFIRMING")}</span>
    </>
  ) : (
    <span>{t("CONFIRM")}</span>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{children}</BottomSheetTrigger>
        <BottomSheetContent
          dir={dir}
          ariaLabel={t("TITLE")}
          className="sm:max-w-sm"
        >
          <BottomSheetHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <LogOutIcon className="size-4" />
              </span>
              <BottomSheetTitle>{t("TITLE")}</BottomSheetTitle>
            </div>
          </BottomSheetHeader>

          <BottomSheetBody className="space-y-3">
            <BottomSheetDescription>
              {t("DESCRIPTION")}
            </BottomSheetDescription>
            {errorAlert}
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
                {confirmButtonContent}
              </Button>
            </div>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent dir={dir} className="text-start sm:max-w-sm">
        <AlertDialogHeader className="text-start">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <LogOutIcon className="size-4" />
            </span>
            <AlertDialogTitle>{t("TITLE")}</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="pt-1 text-xs text-start">
            {t("DESCRIPTION")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorAlert && <div className="py-1">{errorAlert}</div>}

        <AlertDialogFooter className="gap-2 sm:gap-2">
          <AlertDialogCancel
            disabled={isPending}
            onClick={() => setOpen(false)}
            className="h-9 bg-background text-xs"
          >
            {t("CANCEL")}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleLogout}
            className="h-9 text-xs"
          >
            {confirmButtonContent}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
