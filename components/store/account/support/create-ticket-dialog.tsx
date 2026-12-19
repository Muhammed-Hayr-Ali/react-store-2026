"use client"

/**
 * @file components/store/account/support/create-ticket-dialog.tsx
 * @role Responsive modal (Dialog on desktop, BottomSheet on mobile) for opening a new support ticket with optional order link.
 * @inputs open: boolean, onOpenChange: (open: boolean) => void, orderOptions?: SupportOrderOption[], onCreated: (ticket: SupportTicketRow) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import { PlusIcon } from "lucide-react"

import {
  createSupportTicketAction,
  type SupportTicketRow,
} from "@/lib/actions/support_tickets"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"

export interface SupportOrderOption {
  id: string
  order_number: string
  created_at: string
}

interface CreateTicketDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderOptions?: SupportOrderOption[]
  onCreated: (ticket: SupportTicketRow) => void
}

const NO_ORDER_VALUE = "none"

export function CreateTicketDialog({
  open,
  onOpenChange,
  orderOptions = [],
  onCreated,
}: CreateTicketDialogProps) {
  const t = useTranslations("Support")
  const tErrors = useTranslations("ActionErrors")
  const locale = useLocale()
  const format = useFormatter()
  const isMobile = useIsMobile()
  const router = useRouter()

  const [subject, setSubject] = React.useState("")
  const [body, setBody] = React.useState("")
  const [selectedOrderId, setSelectedOrderId] =
    React.useState<string>(NO_ORDER_VALUE)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const dir = locale === "ar" ? "rtl" : "ltr"

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      const result = await createSupportTicketAction({
        subject,
        body,
        orderId: selectedOrderId === NO_ORDER_VALUE ? null : selectedOrderId,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setSubject("")
      setBody("")
      setSelectedOrderId(NO_ORDER_VALUE)
      onCreated(result.data)
      onOpenChange(false)
      toast.success(t("CREATE_SUCCESS"))
      router.refresh()
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="ticket-subject" className="text-xs font-medium">
          {t("SUBJECT_LABEL")}
        </Label>
        <Input
          id="ticket-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={t("SUBJECT_PLACEHOLDER")}
          disabled={isSubmitting}
          minLength={3}
          maxLength={160}
          required
          className="h-9 text-xs"
        />
      </div>

      {orderOptions.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="ticket-order" className="text-xs font-medium">
            {t("ORDER_LABEL")}
          </Label>
          <Select
            dir={dir}
            value={selectedOrderId}
            onValueChange={setSelectedOrderId}
            disabled={isSubmitting}
          >
            <SelectTrigger id="ticket-order" className="h-9 text-xs">
              <SelectValue placeholder={t("ORDER_PLACEHOLDER")} />
            </SelectTrigger>
            <SelectContent dir={dir}>
              <SelectItem value={NO_ORDER_VALUE} className="text-xs">
                {t("ORDER_NONE_OPTION")}
              </SelectItem>
              {orderOptions.map((order) => (
                <SelectItem
                  key={order.id}
                  value={order.id}
                  className="text-xs"
                >
                  <span dir="ltr" className="font-mono">
                    #{order.order_number}
                  </span>{" "}
                  —{" "}
                  {format.dateTime(new Date(order.created_at), {
                    dateStyle: "medium",
                  })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="ticket-body" className="text-xs font-medium">
          {t("MESSAGE_LABEL")}
        </Label>
        <Textarea
          id="ticket-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("MESSAGE_PLACEHOLDER")}
          disabled={isSubmitting}
          minLength={2}
          maxLength={2000}
          rows={5}
          required
          className="resize-none text-xs leading-relaxed"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSubmitting}
          onClick={() => onOpenChange(false)}
          className="h-9 px-4 text-xs font-medium"
        >
          {t("CANCEL_BUTTON")}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting}
          className="h-9 px-4 text-xs font-medium shadow-xs"
        >
          {isSubmitting ? (
            <Spinner className="size-3.5" />
          ) : (
            <PlusIcon className="size-3.5" />
          )}
          <span>{t("SUBMIT_TICKET_BUTTON")}</span>
        </Button>
      </div>
    </form>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent dir={dir} ariaLabel={t("NEW_TICKET_TITLE")}>
          <BottomSheetHeader className="border-b border-border/60 pb-3 text-start">
            <BottomSheetTitle className="text-base font-semibold">
              {t("NEW_TICKET_TITLE")}
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs">
              {t("NEW_TICKET_SUBTITLE")}
            </BottomSheetDescription>
          </BottomSheetHeader>
          <BottomSheetBody className="px-4 py-4">{formContent}</BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={dir} className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle className="text-base font-semibold">
            {t("NEW_TICKET_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("NEW_TICKET_SUBTITLE")}
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  )
}