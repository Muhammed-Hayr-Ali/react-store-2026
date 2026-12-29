"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  HistoryIcon,
  LoaderCircleIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getCustomerCreditLedger } from "@/lib/actions/pos-credits/queries/get-customer-credit-ledger"
import { PosCreditCustomerRow, PosCreditLedgerEntry } from "@/lib/actions/pos-credits"



interface CustomerLedgerSheetProps {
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

export function CustomerLedgerSheet({
  customer,
  open,
  onOpenChange,
}: CustomerLedgerSheetProps) {
  const locale = useLocale()
  const t = useTranslations("PosCreditsManagement")

  const [result, setResult] = React.useState<LedgerQueryResult | null>(null)
  const profileId = customer?.profile_id ?? null

  React.useEffect(() => {
    if (!open || !profileId) return

    let cancelled = false

    getCustomerCreditLedger(profileId)
      .then((res) => {
        if (cancelled) return
        if (!res.success || !res.data) {
          setResult({
            profileId,
            entries: [],
            error: res.error ?? t("GET_LEDGER_ERROR"),
          })
          return
        }

        setResult({
          profileId,
          entries: res.data,
          error: null,
        })
      })
      .catch(() => {
        if (cancelled) return
        setResult({
          profileId,
          entries: [],
          error: t("GET_LEDGER_ERROR"),
        })
      })

    return () => {
      cancelled = true
    }
  }, [open, profileId, t])

  const isCurrentCustomer = Boolean(result && result.profileId === profileId)
  const isLoading = Boolean(open && profileId) && !isCurrentCustomer
  const entries = isCurrentCustomer ? result!.entries : []
  const error = isCurrentCustomer ? result!.error : null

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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <SheetHeader className="text-start">
          <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
            <HistoryIcon className="size-4 text-primary" />
            {t("LEDGER_SHEET_TITLE")}
          </SheetTitle>
          <SheetDescription className="text-xs">
            {customer?.full_name}
            {customer?.phone ? ` · ${customer.phone}` : ""}
          </SheetDescription>
        </SheetHeader>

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
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-xs">{t("LEDGER_TYPE")}</TableHead>
                  <TableHead className="text-xs">
                    {t("LEDGER_AMOUNT")} (SYP)
                  </TableHead>
                  <TableHead className="text-xs">{t("LEDGER_NOTE")}</TableHead>
                  <TableHead className="text-xs">{t("LEDGER_DATE")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => {
                  const isDebit = entry.direction === "debit"
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="py-2.5 text-xs">
                        <Badge
                          variant="outline"
                          className={`gap-1 rounded-full text-[11px] ${
                            isDebit
                              ? "border-amber-500/30 text-amber-600 dark:text-amber-400"
                              : "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {isDebit ? (
                            <ArrowUpRightIcon className="size-3" />
                          ) : (
                            <ArrowDownLeftIcon className="size-3" />
                          )}
                          {entryTypeLabel(entry.entry_type)}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={`py-2.5 text-xs font-semibold whitespace-nowrap tabular-nums ${
                          isDebit
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {isDebit ? "+" : "-"}
                        {Number(entry.amount).toLocaleString(locale)} SYP
                      </TableCell>
                      <TableCell className="max-w-52 py-2.5 text-xs break-words whitespace-normal text-muted-foreground">
                        {entry.reference_note ||
                          paymentMethodLabel(entry.payment_method)}
                      </TableCell>
                      <TableCell className="py-2.5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                        {new Date(entry.created_at).toLocaleDateString(locale)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}