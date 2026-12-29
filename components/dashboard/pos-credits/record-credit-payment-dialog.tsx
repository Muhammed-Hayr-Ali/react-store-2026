"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, WalletIcon } from "lucide-react"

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  recordCreditPaymentSchema,
  recordPosCreditPayment,
  type PosCreditCustomerRow,
  type PosCreditPaymentMethod,
  type RecordCreditPaymentPayload,
} from "@/lib/actions/pos-credits"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface RecordCreditPaymentDialogProps {
  open: boolean
  customer: PosCreditCustomerRow | null
  onOpenChange: (open: boolean) => void
  onRecorded: (payload: RecordCreditPaymentPayload) => void
}

const PAYMENT_METHODS: PosCreditPaymentMethod[] = [
  "cash",
  "sham_cash",
  "card",
  "transfer",
  "other",
]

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

  const rawBalance = Number(customer?.balance_due ?? 0)
  const maxAmount = Math.max(0, rawBalance)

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
          .positive(t("AMOUNT_POSITIVE_ERROR"))
          .max(maxAmount, t("AMOUNT_EXCEEDS_BALANCE_ERROR")),
      }),
    [maxAmount, t]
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
      amount: "",
      paymentMethod: "cash",
      referenceNote: "",
    },
  })

  React.useEffect(() => {
    if (!open || !customer) return
    form.reset({
      profileId: customer.profile_id,
      amount: "",
      paymentMethod: "cash",
      referenceNote: "",
    })
  }, [open, customer, form])

  const handleSubmit = (values: z.output<typeof formSchema>) => {
    if (!customer) return

    startTransition(async () => {
      try {
        const result = await recordPosCreditPayment({
          profileId: customer.profile_id,
          amount: Math.round(values.amount),
          paymentMethod: values.paymentMethod,
          referenceNote: values.referenceNote?.trim() || null,
        })

        if (!result.success || !result.data) {
          toast.error(
            result.error
              ? translateActionError(result.error)
              : t("PAYMENT_ERROR")
          )
          return
        }

        onRecorded(result.data)
        onOpenChange(false)
        toast.success(t("PAYMENT_SUCCESS"))
      } catch {
        toast.error(t("PAYMENT_ERROR"))
      }
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary">
              <WalletIcon className="size-4 text-primary" />
            </span>
            {t("RECORD_PAYMENT_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {customer?.full_name ?? customer?.profile_id} ·{" "}
            {rawBalance < 0 ? (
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
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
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
                    max={maxAmount}
                    value={String(field.value ?? "")}
                    onChange={field.onChange}
                    disabled={isPending || maxAmount <= 0}
                    className="h-9 text-xs tabular-nums"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="paymentMethod"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="pos-credit-method" className="text-xs">
                    {t("PAYMENT_METHOD_LABEL")}
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) =>
                      field.onChange(value as PosCreditPaymentMethod)
                    }
                    disabled={isPending}
                  >
                    <SelectTrigger id="pos-credit-method" className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((method) => (
                        <SelectItem key={method} value={method}>
                          {t(`METHOD_${method.toUpperCase()}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                    className="min-h-16 text-xs"
                  />
                </Field>
              )}
            />
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="h-9 text-xs"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isPending || maxAmount <= 0 || !form.formState.isValid}
              className="h-9 gap-1.5 text-xs"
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