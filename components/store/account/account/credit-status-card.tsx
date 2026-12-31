/**
 * @file components/store/account/account/credit-status-card.tsx
 * @role Server component: shows the current customer's credit balance and free-shipping eligibility.
 */

import { getLocale, getTranslations } from "next-intl/server"
import { TruckIcon, WalletIcon } from "lucide-react"

import { getCustomerCreditStatus } from "@/lib/actions/checkout/queries/customer-credit-status"
import { Badge } from "@/components/ui/badge"

export async function CreditStatusCard() {
  // دون profileId: رصيد المستخدم الحالي فقط
  const result = await getCustomerCreditStatus()
  if (!result.success) return null

  const {
    status,
    balanceDue,
    totalDebit,
    totalCredit,
    qualifiesForFreeShipping,
    freeShippingThreshold,
  } = result.data

  const t = await getTranslations("AccountManager.CREDIT")
  const locale = await getLocale()
  // أرقام لاتينية كما في بقية المتجر
  const numberFormat = new Intl.NumberFormat(`${locale}-u-nu-latn`)
  const money = (value: number) =>
    t("AMOUNT", { amount: numberFormat.format(value) })

  // يشمل سداد الدين إن وُجد
  const remaining = Math.max(0, freeShippingThreshold + balanceDue)

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <WalletIcon className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">{t("TITLE")}</h2>
        </div>
        <Badge
          variant={status === "debit" ? "destructive" : "secondary"}
          className="text-[11px]"
        >
          {t(`STATUS_${status.toUpperCase()}` as never)}
        </Badge>
      </div>

      <p className="text-2xl font-bold tabular-nums">
        {money(Math.abs(balanceDue))}
      </p>

      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <dt className="text-muted-foreground">{t("TOTAL_CREDIT")}</dt>
          <dd className="font-medium tabular-nums">{money(totalCredit)}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-muted-foreground">{t("TOTAL_DEBIT")}</dt>
          <dd className="font-medium tabular-nums">{money(totalDebit)}</dd>
        </div>
      </dl>

      <div className="flex items-start gap-2 border-t pt-3 text-xs">
        <TruckIcon className="size-4 shrink-0 text-muted-foreground" />
        <p>
          {qualifiesForFreeShipping
            ? t("FREE_SHIPPING_ELIGIBLE")
            : t("FREE_SHIPPING_REMAINING", { amount: money(remaining) })}
        </p>
      </div>
    </section>
  )
}
