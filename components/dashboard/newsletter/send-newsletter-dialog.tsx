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
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
        className="w-[calc(100vw-2rem)] gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:max-w-lg sm:p-3"
      >
        <DialogHeader className="rounded-3xl bg-background px-5 py-4 pe-12 text-start">
          <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <MailIcon className="size-4" />
            </span>
            {t("COMPOSE_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("COMPOSE_DESCRIPTION", { count: recipientIds.length })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend} className="contents">
          <DialogBody
            className="rounded-3xl bg-background"
            contentClassName="space-y-4 px-5 py-4"
          >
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
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newsletter-email-locale" className="text-xs">
                {t("EMAIL_LANGUAGE_LABEL")}
              </Label>
              <Select
                value={emailLocale}
                onValueChange={(value) =>
                  setEmailLocale(value === "ar" ? "ar" : "en")
                }
                disabled={isSending}
              >
                <SelectTrigger
                  id="newsletter-email-locale"
                  className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  <SelectItem value="ar" className="rounded-xl text-xs">
                    {t("ARABIC")}
                  </SelectItem>
                  <SelectItem value="en" className="rounded-xl text-xs">
                    {t("ENGLISH")}
                  </SelectItem>
                </SelectContent>
              </Select>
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
                className="min-h-40 resize-y rounded-2xl border-0 bg-muted/60 px-3.5 py-2.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
              />
              <p className="text-end text-[11px] text-muted-foreground">
                {message.length}/5000
              </p>
            </div>

            <Alert className="rounded-2xl border-0 bg-muted/40 px-4 py-3">
              <AlertDescription className="text-xs">
                {t("UNSUBSCRIBE_FOOTER_NOTICE")}
              </AlertDescription>
            </Alert>
          </DialogBody>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={isSending}
              onClick={() => handleOpenChange(false)}
              className="h-9 w-full rounded-full bg-muted/60 px-4 text-xs hover:bg-muted sm:w-auto"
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
              className="h-9 w-full gap-1.5 rounded-full px-4 text-xs shadow-none sm:w-auto"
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
