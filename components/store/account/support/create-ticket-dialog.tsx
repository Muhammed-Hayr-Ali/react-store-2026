"use client"

/**
 * @file components/store/account/support/create-ticket-dialog.tsx
 * @role Responsive modal (Dialog on desktop, BottomSheet on mobile) for opening a new support ticket with optional order link, keyboard-aware viewport sizing, and scrollable form body.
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
import { SCROLL_AREA } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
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

const slimPrimaryThumbClassName =
  "[&_[data-slot=scroll-area-thumb]]:bg-primary [&_[data-radix-scroll-area-thumb]]:bg-primary"

interface KeyboardViewportState {
  isOpen: boolean
  style?: React.CSSProperties
}

function useKeyboardViewport(enabled: boolean): KeyboardViewportState {
  const [state, setState] = React.useState<KeyboardViewportState>({
    isOpen: false,
  })

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return

    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const vvHeight = Math.round(vv.height)
      const vvOffsetTop = Math.round(vv.offsetTop)
      const bottomInset = Math.max(
        0,
        Math.round(window.innerHeight - (vvHeight + vvOffsetTop))
      )
      const keyboardOpen = bottomInset > 40

      if (!keyboardOpen) {
        setState({ isOpen: false })
        return
      }

      const usableHeight = Math.max(240, vvHeight - 12)
      setState({
        isOpen: true,
        style: {
          position: "fixed",
          top: `${vvOffsetTop + 8}px`,
          bottom: `${bottomInset + 4}px`,
          left: "0px",
          right: "0px",
          width: "100vw",
          maxWidth: "100vw",
          height: `${usableHeight}px`,
          maxHeight: `${usableHeight}px`,
          margin: "0px",
          transform: "none",
        },
      })
    }

    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("orientationchange", update)

    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("orientationchange", update)
    }
  }, [enabled])

  return enabled ? state : { isOpen: false }
}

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

  const formId = React.useId()
  const bottomRef = React.useRef<HTMLDivElement | null>(null)
  const keyboard = useKeyboardViewport(open && Boolean(isMobile))

  const dir = locale === "ar" ? "rtl" : "ltr"

  React.useEffect(() => {
    if (!open || !keyboard.isOpen) return
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ block: "nearest" })
    })
  }, [open, keyboard.isOpen, keyboard.style?.height])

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

  const fieldsSection = (
    <div className="space-y-4">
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
          className="h-10 rounded-2xl border-transparent bg-input/50 text-xs transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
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
            <SelectTrigger
              id="ticket-order"
              className="h-10 rounded-2xl border-transparent bg-input/50 text-xs transition-[color,box-shadow,background-color] focus:border-ring focus:ring-3 focus:ring-ring/30"
            >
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
          onFocus={() => {
            requestAnimationFrame(() => {
              bottomRef.current?.scrollIntoView({ block: "nearest" })
            })
          }}
          placeholder={t("MESSAGE_PLACEHOLDER")}
          disabled={isSubmitting}
          minLength={2}
          maxLength={2000}
          rows={5}
          required
          className="max-h-44 min-h-28 resize-none rounded-2xl border-transparent bg-input/50 text-xs leading-relaxed transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
        />
      </div>
      <div ref={bottomRef} />
    </div>
  )

  const footerActions = (
    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isSubmitting}
        onClick={() => onOpenChange(false)}
        className="h-9 rounded-full px-4 text-xs font-medium"
      >
        {t("CANCEL_BUTTON")}
      </Button>
      <Button
        type="submit"
        form={formId}
        size="sm"
        disabled={isSubmitting}
        className="h-9 rounded-full px-4 text-xs font-medium shadow-xs"
      >
        {isSubmitting ? (
          <Spinner className="size-3.5" />
        ) : (
          <PlusIcon className="size-3.5" />
        )}
        <span>{t("SUBMIT_TICKET_BUTTON")}</span>
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent
          dir={dir}
          ariaLabel={t("NEW_TICKET_TITLE")}
          style={keyboard.style}
          className={cn(
            "flex flex-col overflow-hidden",
            keyboard.isOpen
              ? "!translate-none rounded-t-2xl transition-none"
              : "max-h-[85dvh] transition-[max-height] duration-150 ease-out"
          )}
        >
          <BottomSheetHeader className="shrink-0 border-b border-border/60 pb-3 text-start">
            <BottomSheetTitle className="text-base font-medium">
              {t("NEW_TICKET_TITLE")}
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs">
              {t("NEW_TICKET_SUBTITLE")}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <BottomSheetBody className="flex min-h-0 flex-1 flex-col overflow-hidden p-0 shadow-none">
            <form
              id={formId}
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <ScrollArea
                dir={dir}
                type="always"
                className={`min-h-0 flex-1 ${SCROLL_AREA}`}
              >
                <div className="px-4 pt-3.5 pb-5">{fieldsSection}</div>
                <ScrollBar
                  orientation="vertical"
                  className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
                />
              </ScrollArea>
              {footerActions}
            </form>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 text-start sm:max-w-xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 py-3 ps-6 pe-14 text-start">
          <DialogTitle className="text-base font-medium">
            {t("NEW_TICKET_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("NEW_TICKET_SUBTITLE")}
          </DialogDescription>
        </DialogHeader>

        <form
          id={formId}
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ScrollArea dir={dir} className={`min-h-0 flex-1 ${SCROLL_AREA}`}>
            <div className="px-6 py-5">{fieldsSection}</div>
            <ScrollBar
              orientation="vertical"
              className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
            />
          </ScrollArea>
          {footerActions}
        </form>
      </DialogContent>
    </Dialog>
  )
}