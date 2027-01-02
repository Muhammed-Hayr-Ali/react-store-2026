"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { LoaderCircleIcon, Trash2Icon } from "lucide-react"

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
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { NewsletterSubscriber } from "@/lib/actions/newsletter"

interface DeleteSubscriberDialogProps {
  subscriber: NewsletterSubscriber
  isDeleting: boolean
  onDelete: (id: string) => void
  trigger: React.ReactNode
}

export function DeleteSubscriberDialog({
  subscriber,
  isDeleting,
  onDelete,
  trigger,
}: DeleteSubscriberDialogProps) {
  const t = useTranslations("NewsletterSubscribersManagement")
  const [open, setOpen] = React.useState(false)
  const [confirmEmail, setConfirmEmail] = React.useState("")

  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (!isDeleting) {
          setOpen(value)
          if (!value) setConfirmEmail("")
        }
      }}
    >
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent
        onEscapeKeyDown={(event) => {
          if (isDeleting) event.preventDefault()
        }}
        className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col gap-2.5 overflow-hidden rounded-[2rem] border-0 bg-muted/60 p-2 sm:p-3"
      >
        <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
          <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
              <Trash2Icon className="size-4" />
            </span>
            {t("DELETE_DIALOG_TITLE")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-muted-foreground">
            {t("DELETE_DIALOG_DESCRIPTION")}{" "}
            <span className="font-semibold wrap-break-word text-foreground">
              &quot;{subscriber.email}&quot;
            </span>
            . {t("DELETE_DIALOG_WARNING")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="min-h-0 overflow-y-auto rounded-3xl bg-background px-5 py-4">
          <div className="space-y-2">
            <Label
              htmlFor={`confirm-email-${subscriber.id}`}
              className="block text-xs leading-relaxed text-muted-foreground"
            >
              {t("TYPE_EMAIL_TO_CONFIRM")}{" "}
              <span className="font-semibold break-all text-foreground select-all">
                {subscriber.email}
              </span>
            </Label>
            <Input
              id={`confirm-email-${subscriber.id}`}
              value={confirmEmail}
              onChange={(event) => setConfirmEmail(event.target.value)}
              disabled={isDeleting}
              placeholder={t("CONFIRM_EMAIL_PLACEHOLDER")}
              autoComplete="off"
              className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            />
          </div>
        </div>
        <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
          <AlertDialogCancel
            disabled={isDeleting}
            onClick={() => setConfirmEmail("")}
            className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted"
          >
            {t("CANCEL_BUTTON")}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting || confirmEmail !== subscriber.email}
            onClick={() => onDelete(subscriber.id)}
            className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
          >
            {isDeleting && (
              <LoaderCircleIcon className="size-3.5 animate-spin" />
            )}
            {isDeleting ? t("DELETING_BUTTON") : t("DELETE_ACTION")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}