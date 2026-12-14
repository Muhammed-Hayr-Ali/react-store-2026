"use client"

/**
 * @file components/authentication/banned/banned-screen.tsx
 * @description Explains why an account is restricted and offers a sign-out.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, ShieldOffIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { signOut } from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface BannedScreenProps {
  reason: string | null
  /** true عندما يتعذّر التحقق من حالة الحساب (فشل مغلق) */
  checkFailed?: boolean
}

export function BannedScreen({ reason, checkFailed = false }: BannedScreenProps) {
  const t = useTranslations("Banned")
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const handleSignOut = () => {
    startTransition(async () => {
      try {
        const result = await signOut()
        if (!result.success) {
          toast.error(t("SIGN_OUT_ERROR"))
          return
        }
        router.replace(APP_ROUTES.HOME)
        router.refresh()
      } catch {
        toast.error(t("SIGN_OUT_ERROR"))
      }
    })
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-6 text-center sm:p-8">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldOffIcon className="size-8 stroke-[1.5]" aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {checkFailed ? t("CHECK_FAILED_TITLE") : t("TITLE")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {checkFailed ? t("CHECK_FAILED_DESCRIPTION") : t("DESCRIPTION")}
          </p>
        </div>

        {!checkFailed && reason && (
          <div className="rounded-xl border border-border/70 bg-background/70 p-4 text-start">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t("REASON_LABEL")}
            </p>
            <p className="mt-1 text-sm text-foreground">{reason}</p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {checkFailed && (
            <Button
              type="button"
              variant="outline"
              onClick={() => router.refresh()}
              disabled={isPending}
            >
              {t("RETRY")}
            </Button>
          )}

          <Button
            type="button"
            variant="destructive"
            onClick={handleSignOut}
            disabled={isPending}
            className="gap-1.5"
          >
            {isPending && <LoaderCircleIcon className="size-4 animate-spin" />}
            {isPending ? t("SIGNING_OUT") : t("SIGN_OUT")}
          </Button>

          <a
            href={`mailto:${t("SUPPORT_EMAIL")}`}
            className="text-sm text-muted-foreground underline underline-offset-4"
          >
            {t("CONTACT_SUPPORT")}
          </a>
        </div>
      </div>
    </main>
  )
}
