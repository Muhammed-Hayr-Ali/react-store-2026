"use client"

/**
 * @file components/dashboard/pos-credits/set-credit-limit-dialog.tsx
 * @description Edits a customer's credit limit (0 disables borrowing).
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, SlidersHorizontalIcon } from "lucide-react"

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
  setCreditLimitSchema,
  setPosCreditLimit,
  type PosCreditCustomerRow,
} from "@/lib/actions/pos-credits"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { CreditUsageBar } from "./credit-usage-bar"

interface SetCreditLimitDialogProps {
  open: boolean
  customer: PosCreditCustomerRow | null
  onOpenChange: (open: boolean) => void
  onSaved: (profileId: string, creditLimit: number) => void
}

export function SetCreditLimitDialog({
  open,
  customer,
  onOpenChange,
  onSaved,
}: SetCreditLimitDialogProps) {
  const locale = useLocale()
  const t = useTranslations("PosCreditsManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()

  const currentLimit = Number(customer?.credit_limit ?? 0)
  const currentBalance = Number(customer?.balance_due ?? 0)

  const formSchema = React.useMemo(
    () =>
      setCreditLimitSchema.extend({
        creditLimit: z.coerce
          .number()
          .finite()
          .min(0, t("CREDIT_LIMIT_MIN_ERROR")),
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
      creditLimit: currentLimit,
    },
  })

  const watchedLimit = Number(
    useWatch({ control: form.control, name: "creditLimit" }) || 0
  )
  const isZeroLimit = watchedLimit <= 0
  const isBelowBalance = watchedLimit > 0 && watchedLimit < currentBalance

  React.useEffect(() => {
    if (!open || !customer) return
    form.reset({
      profileId: customer.profile_id,
      creditLimit: Number(customer.credit_limit ?? 0),
    })
  }, [open, customer, form])

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return
    onOpenChange(nextOpen)
    if (!nextOpen) {
      form.reset({
        profileId: customer?.profile_id ?? "",
        creditLimit: currentLimit,
      })
    }
  }

  const handleSubmit = (values: z.output<typeof formSchema>) => {
    if (!customer) return
    const normalizedLimit = Math.max(0, Math.round(values.creditLimit))

    startTransition(async () => {
      try {
        const result = await setPosCreditLimit({
          profileId: customer.profile_id,
          creditLimit: normalizedLimit,
        })

        if (!result.success) {
          toast.error(
            result.error
              ? translateActionError(result.error)
              : t("CREDIT_LIMIT_ERROR")
          )
          return
        }

        onSaved(customer.profile_id, normalizedLimit)
        onOpenChange(false)
        toast.success(t("CREDIT_LIMIT_SUCCESS"))
      } catch {
        toast.error(t("CREDIT_LIMIT_ERROR"))
      }
    })
  }

  const balanceSummary =
    currentBalance < 0 ? (
      <>
        {t("CREDIT_BALANCE")}:{" "}
        <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
          +{Math.abs(currentBalance).toLocaleString(locale)} SYP
        </span>
      </>
    ) : (
      <>
        {t("CURRENT_BALANCE")}:{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {currentBalance.toLocaleString(locale)} SYP
        </span>
      </>
    )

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
              <SlidersHorizontalIcon className="size-4 text-primary" />
            </span>
            {t("SET_CREDIT_LIMIT_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground tabular-nums">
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
            <FieldGroup className="space-y-3.5">
              <Controller
                name="creditLimit"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel
                      htmlFor="pos-credit-limit"
                      className="text-xs"
                    >
                      {t("CREDIT_LIMIT_LABEL")} (SYP)
                    </FieldLabel>
                    <Input
                      id="pos-credit-limit"
                      type="number"
                      step="1"
                      min="0"
                      value={field.value === 0 ? "0" : String(field.value ?? "")}
                      onChange={field.onChange}
                      disabled={isPending}
                      className="h-9 text-xs tabular-nums"
                      aria-invalid={fieldState.invalid}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        form.setValue("creditLimit", 0, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      disabled={isPending}
                      aria-pressed={isZeroLimit}
                      className="h-8 rounded-full text-xs aria-pressed:bg-muted aria-pressed:font-semibold"
                    >
                      {t("SET_LIMIT_TO_ZERO")}
                    </Button>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              {isZeroLimit ? (
                currentBalance > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-[11px] text-amber-700 dark:text-amber-300">
                    {t("CREDIT_LIMIT_BELOW_BALANCE")}
                  </div>
                )
              ) : (
                <div className="space-y-1.5 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5">
                  <CreditUsageBar
                    balance={currentBalance}
                    limit={watchedLimit}
                  />
                  {isBelowBalance && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      {t("CREDIT_LIMIT_BELOW_BALANCE")}
                    </p>
                  )}
                </div>
              )}
            </FieldGroup>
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
              {isPending ? t("SAVING_BUTTON") : t("SAVE_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}