"use client"

/**
 * @file components/authentication/banned/banned-screen.tsx
 * @description Explains why an account is restricted and offers a sign-out.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, ShieldOffIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { signOut } from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"

export function BannedScreen() {
  const t = useTranslations("Banned")
  const [isPending, startTransition] = React.useTransition()

  const handleSignOut = () => {
    startTransition(async () => {
      try {
        const result = await signOut()
        if (!result.success) {
          toast.error(t("SIGN_OUT_ERROR"))
        }
      } catch {
        toast.error(t("SIGN_OUT_ERROR"))
      } finally {
        window.location.replace(APP_ROUTES.HOME)
      }
    })
  }

  return (
    <main className="flex min-h-dvh w-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-6 text-center sm:p-8">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldOffIcon className="size-8 stroke-[1.5]" aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("DESCRIPTION")}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="destructive"
            onClick={handleSignOut}
            disabled={isPending}
            className="w-full gap-1.5"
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