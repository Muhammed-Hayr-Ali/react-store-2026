"use client"

/**
 * @file components/dashboard/pos-credits/customer-ledger-dialog.tsx
 * @description Shows a customer's credit ledger with totals and links to the related sales.
 */

import * as React from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ExternalLinkIcon,
  HistoryIcon,
  LoaderCircleIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  getCustomerCreditLedger,
  type PosCreditCustomerRow,
  type PosCreditLedgerEntry,
} from "@/lib/actions/pos-credits"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface CustomerLedgerDialogProps {
  customer: PosCreditCustomerRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface LedgerQueryResult {
  profileId: string
  entries: PosCreditLedgerEntry[]
  error: string | null
}

const KNOWN_PAYMENT_METHODS = new Set([
  "cash",
  "sham_cash",
  "card",
  "transfer",
  "other",
])

export function CustomerLedgerDialog({
  customer,
  open,
  onOpenChange,
}: CustomerLedgerDialogProps) {
  const locale = useLocale()
  const t = useTranslations("PosCreditsManagement")
  const translateActionError = useActionErrorTranslator()

  const [result, setResult] = React.useState<LedgerQueryResult | null>(null)
  const profileId = customer?.profile_id ?? null

  React.useEffect(() => {
    if (!open || !profileId) return

    let cancelled = false

    getCustomerCreditLedger(profileId).then((res) => {
      if (cancelled) return
      if (!res.success) {
        setResult({
          profileId,
          entries: [],
          error: res.error
            ? translateActionError(res.error)
            : t("GET_LEDGER_ERROR"),
        })
        return
      }

      setResult({
        profileId,
        entries: res.data ?? [],
        error: null,
      })
    })

    return () => {
      cancelled = true
    }
  }, [open, profileId, t, translateActionError])

  const isCurrentCustomer = Boolean(result && result.profileId === profileId)
  const isLoading = Boolean(open && profileId) && !isCurrentCustomer
  const entries = React.useMemo(
    () => (isCurrentCustomer ? result!.entries : []),
    [isCurrentCustomer, result]
  )
  const error = isCurrentCustomer ? result!.error : null

  const totals = React.useMemo(() => {
    let debit = 0
    let credit = 0
    for (const entry of entries) {
      const amt = Number(entry.amount ?? 0)
      if (entry.direction === "debit") debit += amt
      else credit += amt
    }
    return { debit, credit, net: debit - credit }
  }, [entries])

  const entryTypeLabel = (type: PosCreditLedgerEntry["entry_type"]) => {
    switch (type) {
      case "sale_debit":
        return t("ENTRY_SALE_DEBIT")
      case "payment_credit":
        return t("ENTRY_PAYMENT_CREDIT")
      case "return_credit":
        return t("ENTRY_RETURN_CREDIT")
      case "adjustment":
        return t("ENTRY_ADJUSTMENT")
      default:
        return type
    }
  }

  const paymentMethodLabel = (method: string | null) => {
    if (!method) return "—"
    const normalized = method.toLowerCase()
    if (KNOWN_PAYMENT_METHODS.has(normalized)) {
      return t(`METHOD_${normalized.toUpperCase()}`)
    }
    return method
  }

  const rows = entries.map((entry) => {
    const isDebit = entry.direction === "debit"
    const saleId =
      "sale_id" in entry && typeof entry.sale_id === "string"
        ? entry.sale_id
        : null
    const tone = isDebit
      ? "text-amber-600 dark:text-amber-400"
      : "text-emerald-600 dark:text-emerald-400"
    const method = entry.payment_method
      ? paymentMethodLabel(entry.payment_method)
      : null

    return {
      id: entry.id,
      tone,
      amount: `${isDebit ? "+" : "-"}${Number(entry.amount).toLocaleString(locale)}`,
      note: entry.reference_note || method || "—",
      method: entry.reference_note ? method : null,
      date: new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(entry.created_at)),
      badge: (
        <Badge
          variant="outline"
          className={`gap-1 rounded-full px-2 py-0.5 text-xs leading-tight font-normal ${tone} ${
            isDebit ? "border-amber-500/30" : "border-emerald-500/30"
          }`}
        >
          {isDebit ? (
            <ArrowUpRightIcon className="size-3" />
          ) : (
            <ArrowDownLeftIcon className="size-3" />
          )}
          {entryTypeLabel(entry.entry_type)}
        </Badge>
      ),
      saleLink: saleId ? (
        <Link
          href={`/${locale}${APP_ROUTES.DASHBOARD.INVOICES}/${saleId}`}
          onClick={() => onOpenChange(false)}
          className="inline-flex items-center gap-1 text-[11px] whitespace-nowrap text-primary hover:underline"
        >
          <span>{t("VIEW_SALE_ACTION")}</span>
          <ExternalLinkIcon className="size-3" />
        </Link>
      ) : null,
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="flex h-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[88dvh] sm:w-full sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <HistoryIcon className="size-4 text-primary" />
            </span>
            {t("LEDGER_SHEET_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {customer?.full_name}
            {customer?.phone && (
              <>
                {" · "}
                <span dir="ltr">{customer.phone}</span>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {!isLoading && !error && entries.length > 0 && (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs tabular-nums">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t("TOTAL_DEBIT")}
                </p>
                <p className="font-semibold text-amber-600 dark:text-amber-400">
                  {totals.debit.toLocaleString(locale)} SYP
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t("TOTAL_CREDIT")}
                </p>
                <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {totals.credit.toLocaleString(locale)} SYP
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t("NET_BALANCE")}
                </p>
                <p
                  className={`font-semibold ${
                    totals.net > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {totals.net.toLocaleString(locale)} SYP
                </p>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-1 items-center justify-center py-12">
              <LoaderCircleIcon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <p className="py-8 text-center text-xs text-destructive">{error}</p>
          ) : entries.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              {t("NO_LEDGER_ENTRIES")}
            </p>
          ) : (
            <>
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs sm:hidden">
                {rows.map((row) => (
                  <li key={row.id} className="space-y-1.5 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {row.badge}
                      <span
                        className={`text-xs font-semibold whitespace-nowrap tabular-nums ${row.tone}`}
                      >
                        {row.amount} SYP
                      </span>
                    </div>
                    <p className="text-xs wrap-break-word text-muted-foreground">
                      {row.note}
                      {row.method ? ` · ${row.method}` : ""}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {row.date}
                      </span>
                      {row.saleLink}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-hidden rounded-xl border border-border bg-card shadow-xs sm:block">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-xs font-medium text-muted-foreground">
                        {t("LEDGER_TYPE")}
                      </TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground">
                        {t("LEDGER_AMOUNT")} (SYP)
                      </TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground">
                        {t("LEDGER_NOTE")}
                      </TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground">
                        {t("LEDGER_DATE")}
                      </TableHead>
                      <TableHead className="w-px text-end text-xs font-medium text-muted-foreground" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="py-2.5 text-xs">
                          {row.badge}
                        </TableCell>
                        <TableCell
                          className={`py-2.5 text-xs font-semibold whitespace-nowrap tabular-nums ${row.tone}`}
                        >
                          {row.amount} SYP
                        </TableCell>
                        <TableCell className="max-w-52 py-2.5 text-xs wrap-break-word whitespace-normal text-muted-foreground">
                          <p>{row.note}</p>
                          {row.method && (
                            <span className="text-[10px] text-muted-foreground/80">
                              {row.method}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                          {row.date}
                        </TableCell>
                        <TableCell className="py-2.5 text-end">
                          {row.saleLink}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-border/60 px-4 py-3 sm:px-6 sm:py-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 w-full text-xs sm:w-auto"
          >
            {t("CLOSE_BUTTON")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
