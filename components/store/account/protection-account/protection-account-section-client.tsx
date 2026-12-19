"use client"

/**
 * @file components/store/account/account-protection/protection-account-section-client.tsx
 * @role Client UI for managing Two-Factor Authentication (TOTP enrollment dialog and factor removal).
 * @inputs initialStatus: MfaStatusPayload
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useFormatter, useTranslations } from "next-intl"
import {
  KeyRoundIcon,
  PlusIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from "lucide-react"

import { useRouter } from "@/i18n/navigation"
import type { MfaFactorSummary, MfaStatusPayload } from "@/lib/actions/mfa"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ProtectionEnrollDialog } from "./protection-enroll-dialog"
import { ProtectionRemoveFactorDialog } from "./protection-remove-factor-dialog"

interface ProtectionAccountSectionClientProps {
  initialStatus: MfaStatusPayload
}

export function ProtectionAccountSectionClient({
  initialStatus,
}: ProtectionAccountSectionClientProps) {
  const t = useTranslations("AccountProtection")
  const format = useFormatter()
  const router = useRouter()

  const [enrollDialogOpen, setEnrollDialogOpen] = React.useState(false)
  const [factorToRemove, setFactorToRemove] =
    React.useState<MfaFactorSummary | null>(null)

  const verifiedFactors = React.useMemo(
    () => initialStatus.factors.filter((f) => f.status === "verified"),
    [initialStatus.factors]
  )

  const isMfaEnabled = verifiedFactors.length > 0

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              {t("TITLE")}
            </h1>
            <Badge
              variant={isMfaEnabled ? "secondary" : "outline"}
              className="gap-1 text-[11px] font-medium"
            >
              {isMfaEnabled ? (
                <ShieldCheckIcon aria-hidden="true" className="size-3" />
              ) : (
                <ShieldAlertIcon aria-hidden="true" className="size-3" />
              )}
              <span>
                {t(isMfaEnabled ? "STATUS_ENABLED" : "STATUS_DISABLED")}
              </span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{t("SUBTITLE")}</p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => setEnrollDialogOpen(true)}
          className="h-9 w-fit px-4 text-xs font-medium"
        >
          <PlusIcon className="size-3.5" />
          <span>{t("SETUP_TOTP_BUTTON")}</span>
        </Button>
      </div>

      <section className="flex flex-col gap-6">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">
            {t("TOTP_TITLE")}
          </h2>
          <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
            {t("TOTP_DESCRIPTION")}
          </p>
        </div>

        {initialStatus.factors.length > 0 && (
          <div className="space-y-3 border-t pt-6">
            <h3 className="text-xs font-medium text-muted-foreground">
              {t("ENROLLED_FACTORS_TITLE")}
            </h3>

            <ul className="divide-y border-y">
              {initialStatus.factors.map((factor) => {
                const isVerified = factor.status === "verified"

                return (
                  <li
                    key={factor.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <KeyRoundIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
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
                      className="shrink-0 text-muted-foreground hover:bg-destructive/5 hover:text-destructive"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </section>

      <ProtectionEnrollDialog
        open={enrollDialogOpen}
        onOpenChange={setEnrollDialogOpen}
        onEnrolled={() => router.refresh()}
      />

      <ProtectionRemoveFactorDialog
        factor={factorToRemove}
        sessionLevel={initialStatus.assurance.currentLevel}
        onClose={() => setFactorToRemove(null)}
      />
    </div>
  )
}