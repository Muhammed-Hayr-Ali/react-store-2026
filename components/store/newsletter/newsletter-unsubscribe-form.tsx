"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  MailXIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { unsubscribeNewsletterSubscriber } from "@/lib/actions/newsletter"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { cn } from "@/lib/utils"

const UNSUBSCRIBE_REASON_CODES = [
  "TOO_MANY_EMAILS",
  "CONTENT_NOT_RELEVANT",
  "DID_NOT_SUBSCRIBE",
  "OTHER",
] as const

type UnsubscribeReasonCode = (typeof UNSUBSCRIBE_REASON_CODES)[number]

interface NewsletterUnsubscribeFormProps {
  email: string | null
  token: string | null
}

export function NewsletterUnsubscribeForm({
  email,
  token,
}: NewsletterUnsubscribeFormProps) {
  const t = useTranslations("NewsletterUnsubscribe")
  const translateActionError = useActionErrorTranslator()

  const [reasons, setReasons] = React.useState<UnsubscribeReasonCode[]>([])
  const [otherReason, setOtherReason] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isComplete, setIsComplete] = React.useState(false)
  const [isInvalid, setIsInvalid] = React.useState(!token || !email)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || isSubmitting) return

    if (reasons.includes("OTHER") && !otherReason.trim()) {
      toast.error(t("OTHER_REASON_REQUIRED"))
      return
    }

    const formattedReason = reasons
      .map((code) => (code === "OTHER" ? otherReason.trim() : t(code)))
      .filter(Boolean)
      .join(" | ")

    setIsSubmitting(true)
    try {
      const result = await unsubscribeNewsletterSubscriber({
        token,
        reason: formattedReason || null,
      })

      if (result.success) {
        setIsComplete(true)
        toast.success(t("SUCCESS_TITLE"))
        return
      }

      if (result.error === "NEWSLETTER_UNSUBSCRIBE_ERROR") {
        setIsInvalid(true)
        toast.error(t("INVALID_TITLE"))
        return
      }

      toast.error(translateActionError(result.error))
    } catch {
      toast.error(t("FAILURE"))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="w-full max-w-lg rounded-2xl border border-border/70 bg-card p-6 shadow-xs sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div
          className={cn(
            "mb-4 flex size-12 items-center justify-center rounded-2xl",
            isComplete
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : isInvalid
                ? "bg-destructive/10 text-destructive"
                : "bg-secondary text-foreground"
          )}
        >
          {isComplete ? (
            <CheckCircle2Icon className="size-6" />
          ) : isInvalid ? (
            <AlertCircleIcon className="size-6" />
          ) : (
            <MailXIcon className="size-6" />
          )}
        </div>

        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {isComplete
            ? t("SUCCESS_TITLE")
            : isInvalid
              ? t("INVALID_TITLE")
              : t("TITLE")}
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {isComplete
            ? t("SUCCESS_DESCRIPTION")
            : isInvalid
              ? t("INVALID_DESCRIPTION")
              : t("DESCRIPTION")}
        </p>
      </div>

      {token && email && !isInvalid && !isComplete && (
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("EMAIL_LABEL")}
            </p>
            <p
              dir="ltr"
              className="rounded-xl border border-border/60 bg-muted/40 px-3.5 py-2.5 text-center font-mono text-sm text-foreground"
            >
              {email}
            </p>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">
              {t("REASONS_LABEL")}
            </legend>
            {UNSUBSCRIBE_REASON_CODES.map((reason) => {
              const checked = reasons.includes(reason)
              return (
                <label
                  key={reason}
                  htmlFor={`newsletter-reason-${reason}`}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors",
                    checked
                      ? "border-primary/40 bg-primary/5 text-foreground"
                      : "border-border/70 bg-background hover:bg-muted/40"
                  )}
                >
                  <Checkbox
                    id={`newsletter-reason-${reason}`}
                    checked={checked}
                    onCheckedChange={(isChecked) => {
                      setReasons((current) =>
                        isChecked === true
                          ? [...current, reason]
                          : current.filter((item) => item !== reason)
                      )
                    }}
                    disabled={isSubmitting}
                  />
                  <span>{t(reason)}</span>
                </label>
              )
            })}
          </fieldset>

          {reasons.includes("OTHER") && (
            <div className="space-y-1.5">
              <Textarea
                value={otherReason}
                onChange={(event) => setOtherReason(event.target.value)}
                placeholder={t("OTHER_REASON_PLACEHOLDER")}
                maxLength={500}
                rows={3}
                disabled={isSubmitting}
                aria-label={t("OTHER_REASON_PLACEHOLDER")}
                className="resize-none rounded-xl text-sm"
              />
              <p className="text-end text-[11px] text-muted-foreground tabular-nums">
                {otherReason.length}/500
              </p>
            </div>
          )}

          <Button
            type="submit"
            variant="destructive"
            disabled={isSubmitting}
            className="h-10 w-full rounded-xl"
          >
            {isSubmitting ? (
              <>
                <Spinner className="me-2 size-4" />
                {t("SUBMITTING")}
              </>
            ) : (
              t("SUBMIT")
            )}
          </Button>
        </form>
      )}

      {(isComplete || isInvalid) && (
        <div className="mt-6 flex justify-center">
          <Button asChild variant="outline" className="gap-2 rounded-xl">
            <Link href="/">
              <ArrowLeftIcon className="size-4 rtl:rotate-180" />
              <span>{t("BACK_HOME")}</span>
            </Link>
          </Button>
        </div>
      )}
    </section>
  )
}