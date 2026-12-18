"use client"

/**
 * @file components/dashboard/newsletter-subscribers/send-newsletter-dialog.tsx
 * @role Dialog component for composing and dispatching newsletter broadcast emails to selected subscribers.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { MailIcon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"

import { sendNewsletterBroadcast } from "@/lib/actions/newsletter"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface SendNewsletterDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  recipientIds: string[]
  onSuccess?: (sentRecipientIds: string[]) => void
}

export function SendNewsletterDialog({
  open,
  onOpenChange,
  recipientIds,
  onSuccess,
}: SendNewsletterDialogProps) {
  const locale = useLocale()
  const t = useTranslations("NewsletterSubscribersManagement")
  const translateActionError = useActionErrorTranslator()

  const [emailLocale, setEmailLocale] = React.useState<"ar" | "en">(
    locale === "ar" ? "ar" : "en"
  )
  const [subject, setSubject] = React.useState(() => t("DEFAULT_SUBJECT"))
  const [message, setMessage] = React.useState("")
  const [isSending, startSending] = React.useTransition()

  const resetForm = () => {
    setEmailLocale(locale === "ar" ? "ar" : "en")
    setSubject(t("DEFAULT_SUBJECT"))
    setMessage("")
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (isSending) return
    onOpenChange(nextOpen)
    if (!nextOpen) {
      resetForm()
    }
  }

  function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    startSending(async () => {
      try {
        const result = await sendNewsletterBroadcast({
          subject: subject.trim(),
          message: message.trim(),
          locale: emailLocale,
          recipientIds,
          expectedRecipientCount: recipientIds.length,
        })

        if (result.success) {
          toast.success(
            t("SEND_SUCCESS_TOAST", { count: result.data.sentCount })
          )
          onSuccess?.(recipientIds)
          resetForm()
          onOpenChange(false)
          return
        }

        if (result.error === "NEWSLETTER_EMAIL_PARTIAL_FAILURE") {
          const failedEmails = result.fieldErrors?.recipients ?? []
          toast.error(
            t("SEND_PARTIAL_FAILURE", {
              sent: Math.max(0, recipientIds.length - failedEmails.length),
              failed: failedEmails.length,
            })
          )
          return
        }

        toast.error(translateActionError(result.error))
      } catch {
        toast.error(t("UNEXPECTED_ERROR"))
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isSending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isSending) event.preventDefault()
        }}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-lg"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <MailIcon className="size-4 text-primary" />
            </span>
            {t("COMPOSE_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("COMPOSE_DESCRIPTION", { count: recipientIds.length })}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSend}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            <div className="space-y-1.5">
              <Label htmlFor="newsletter-subject" className="text-xs">
                {t("SUBJECT_LABEL")}
              </Label>
              <Input
                id="newsletter-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={200}
                required
                disabled={isSending}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newsletter-email-locale" className="text-xs">
                {t("EMAIL_LANGUAGE_LABEL")}
              </Label>
              <select
                id="newsletter-email-locale"
                value={emailLocale}
                onChange={(event) =>
                  setEmailLocale(event.target.value === "ar" ? "ar" : "en")
                }
                disabled={isSending}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="ar">{t("ARABIC")}</option>
                <option value="en">{t("ENGLISH")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newsletter-message" className="text-xs">
                {t("MESSAGE_LABEL")}
              </Label>
              <Textarea
                id="newsletter-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={5000}
                rows={8}
                required
                disabled={isSending}
                placeholder={t("MESSAGE_PLACEHOLDER")}
                className="min-h-40 resize-y text-xs"
              />
              <p className="text-end text-[11px] text-muted-foreground">
                {message.length}/5000
              </p>
            </div>

            <Alert>
              <AlertDescription className="text-xs">
                {t("UNSUBSCRIBE_FOOTER_NOTICE")}
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSending}
              onClick={() => handleOpenChange(false)}
              className="h-9 w-full text-xs sm:w-auto"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={
                isSending ||
                !subject.trim() ||
                !message.trim() ||
                recipientIds.length === 0
              }
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {isSending ? (
                <>
                  <Spinner className="size-3.5" />
                  {t("SENDING_BUTTON")}
                </>
              ) : (
                <>
                  <MailIcon className="size-3.5" />
                  {t("SEND_BUTTON", { count: recipientIds.length })}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
