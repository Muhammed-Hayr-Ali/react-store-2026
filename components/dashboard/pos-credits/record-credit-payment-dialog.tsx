"use client"

/**
 * @file components/dashboard/pos-credits/record-credit-payment-dialog.tsx
 * @description Records a cash payment against a customer's credit balance, allowing overpayments.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon, WalletIcon } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  recordCreditPaymentSchema,
  recordPosCreditPayment,
  type PosCreditCustomerRow,
  type RecordCreditPaymentPayload,
} from "@/lib/actions/pos-credits"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { cn } from "@/lib/utils"

interface RecordCreditPaymentDialogProps {
  open: boolean
  customer: PosCreditCustomerRow | null
  onOpenChange: (open: boolean) => void
  onRecorded: (payload: RecordCreditPaymentPayload) => void
}

function useIsMobileSheet(): boolean {
  const [isMobile, setIsMobile] = React.useState(false)

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const mediaQuery = window.matchMedia("(max-width: 639px)")
    const update = () => setIsMobile(mediaQuery.matches)
    update()
    mediaQuery.addEventListener("change", update)
    return () => mediaQuery.removeEventListener("change", update)
  }, [])

  return isMobile
}

export function RecordCreditPaymentDialog({
  open,
  customer,
  onOpenChange,
  onRecorded,
}: RecordCreditPaymentDialogProps) {
  const locale = useLocale()
  const t = useTranslations("PosCreditsManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()
  const isMobile = useIsMobileSheet()

  const rawBalance = Number(customer?.balance_due ?? 0)
  const debtAmount = Math.max(0, rawBalance)

  const formatSyp = React.useCallback(
    (value: number) => `${Math.abs(value).toLocaleString(locale)} SYP`,
    [locale]
  )

  const formSchema = React.useMemo(
    () =>
      recordCreditPaymentSchema.extend({
        amount: z.coerce
          .number()
          .finite()
          .positive(t("AMOUNT_POSITIVE_ERROR")),
      }),
    [t]
  )

  const form = useForm<
    z.input<typeof formSchema>,
    unknown,
    z.output<typeof formSchema>
  >({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: {
      profileId: customer?.profile_id ?? "",
      amount: 0,
      referenceNote: "",
    },
  })

  const watchedAmount = Number(
    useWatch({ control: form.control, name: "amount" }) || 0
  )
  const balanceAfterPayment = rawBalance - watchedAmount

  const quickAmounts = [
    { label: "25%", value: Math.round(debtAmount * 0.25) },
    { label: "50%", value: Math.round(debtAmount * 0.5) },
    { label: t("PAY_FULL_BALANCE"), value: debtAmount },
  ]

  React.useEffect(() => {
    if (!open || !customer) return
    form.reset({
      profileId: customer.profile_id,
      amount: 0,
      referenceNote: "",
    })
  }, [open, customer, form])

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    onOpenChange(nextOpen)
    if (!nextOpen) {
      form.reset({
        profileId: customer?.profile_id ?? "",
        amount: 0,
        referenceNote: "",
      })
    }
  }

  const handleSubmit = (values: z.output<typeof formSchema>) => {
    if (!customer) return

    startTransition(async () => {
      try {
        const result = await recordPosCreditPayment({
          profileId: customer.profile_id,
          amount: Math.round(values.amount),
          paymentMethod: "cash",
          referenceNote: values.referenceNote?.trim() || null,
        })

        if (!result.success) {
          toast.error(
            result.error
              ? translateActionError(result.error)
              : t("PAYMENT_ERROR")
          )
          return
        }

        if (!result.data) {
          toast.error(t("PAYMENT_ERROR"))
          return
        }

        onRecorded(result.data)
        form.reset({
          profileId: customer.profile_id,
          amount: 0,
          referenceNote: "",
        })
        onOpenChange(false)
        toast.success(t("PAYMENT_SUCCESS"))
      } catch {
        toast.error(t("PAYMENT_ERROR"))
      }
    })
  }

  const balanceSummary =
    rawBalance < 0 ? (
      <>
        {t("CREDIT_BALANCE")}:{" "}
        <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
          {formatSyp(rawBalance)}
        </span>
      </>
    ) : (
      <>
        {t("CURRENT_BALANCE")}:{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {formatSyp(rawBalance)}
        </span>
      </>
    )

  const formFields = (
    <FieldGroup className="space-y-3.5">
      <Controller
        name="amount"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="pos-credit-amount" className="text-xs">
              {t("PAYMENT_AMOUNT_LABEL")} (SYP)
            </FieldLabel>
            <Input
              id="pos-credit-amount"
              type="number"
              step="1"
              min="1"
              value={field.value ? String(field.value) : ""}
              onChange={field.onChange}
              disabled={isPending}
              className="h-9 text-xs tabular-nums"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            <div className="grid grid-cols-3 gap-2">
              {quickAmounts.map((quick) => (
                <Button
                  key={quick.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    form.setValue("amount", quick.value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  disabled={isPending || quick.value <= 0}
                  aria-pressed={watchedAmount === quick.value}
                  className="h-8 rounded-full text-xs aria-pressed:bg-muted aria-pressed:font-semibold"
                >
                  {quick.label}
                </Button>
              ))}
            </div>
          </Field>
        )}
      />

      <Controller
        name="referenceNote"
        control={form.control}
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor="pos-credit-note" className="text-xs">
              {t("REFERENCE_NOTE_LABEL")}
            </FieldLabel>
            <Textarea
              id="pos-credit-note"
              value={field.value ?? ""}
              onChange={field.onChange}
              disabled={isPending}
              className="min-h-18 resize-y text-xs"
            />
          </Field>
        )}
      />

      <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-xs">
        <span className="text-muted-foreground">
          {balanceAfterPayment < 0
            ? t("CREDIT_BALANCE")
            : t("REMAINING_BALANCE")}
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            balanceAfterPayment < 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-foreground"
          )}
        >
          {balanceAfterPayment < 0
            ? `+${formatSyp(balanceAfterPayment)}`
            : formatSyp(balanceAfterPayment)}
        </span>
      </div>
    </FieldGroup>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetContent
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (isPending) event.preventDefault()
          }}
          onEscapeKeyDown={(event) => {
            if (isPending) event.preventDefault()
          }}
          className="gap-0"
        >
          <BottomSheetHeader className="border-b border-border/60 pb-3">
            <BottomSheetTitle className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
                <WalletIcon className="size-4 text-primary" />
              </span>
              {t("RECORD_PAYMENT_TITLE")}
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs text-muted-foreground">
              {customer?.full_name ?? customer?.profile_id} · {balanceSummary}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <form
            onSubmit={(event) => {
              event.stopPropagation()
              void form.handleSubmit(handleSubmit)(event)
            }}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <BottomSheetBody className="overflow-y-auto py-4">
              {formFields}
            </BottomSheetBody>

            <BottomSheetFooter className="border-t border-border/60 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
                className="h-9 w-full text-xs"
              >
                {t("CANCEL_BUTTON")}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !form.formState.isValid}
                className="h-9 w-full gap-1.5 text-xs"
              >
                {isPending && (
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                )}
                {isPending ? t("SAVING_BUTTON") : t("CONFIRM_PAYMENT_BUTTON")}
              </Button>
            </BottomSheetFooter>
          </form>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="flex h-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[88dvh] sm:w-full sm:max-w-md"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <WalletIcon className="size-4 text-primary" />
            </span>
            {t("RECORD_PAYMENT_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {customer?.full_name ?? customer?.profile_id} · {balanceSummary}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            event.stopPropagation()
            void form.handleSubmit(handleSubmit)(event)
          }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {formFields}
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              className="h-9 w-full text-xs sm:w-auto"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isPending || !form.formState.isValid}
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {isPending && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              {isPending ? t("SAVING_BUTTON") : t("CONFIRM_PAYMENT_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}