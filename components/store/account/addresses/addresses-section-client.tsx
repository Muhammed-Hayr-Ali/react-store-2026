"use client"

/**
 * @file components/store/account/addresses/addresses-section-client.tsx
 * @role Client UI for customer saved delivery addresses with address cards and responsive add-address popover/sheet.
 * @inputs addresses: AddressRow[]
 * @outputs Rendered JSX.
 */

import { useTranslations } from "next-intl"
import { MapPinIcon } from "lucide-react"

import type { AddressRow } from "@/lib/actions/addresses"
import { AddressCard } from "./address-card"
import { AddressFormDialog } from "./address-form-dialog"

interface AddressesSectionClientProps {
  addresses: AddressRow[]
}

export function AddressesSectionClient({
  addresses,
}: AddressesSectionClientProps) {
  const t = useTranslations("Addresses")
  const hasAddresses = addresses.length > 0
  // العنوان الافتراضي يظهر أولاً
  const sortedAddresses = [...addresses].sort(
    (a, b) => Number(b.is_default) - Number(a.is_default)
  )

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground">{t("SUBTITLE")}</p>
        </div>

        {/* في الحالة الفارغة يكفي زر الإضافة داخل البطاقة */}
        {hasAddresses && <AddressFormDialog />}
      </div>

      {!hasAddresses ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPinIcon className="size-5" />
          </div>
          <h2 className="mt-3.5 text-sm font-semibold text-foreground">
            {t("EMPTY_TITLE")}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {t("EMPTY_DESCRIPTION")}
          </p>
          <div className="mt-5">
            <AddressFormDialog defaultIsDefault />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sortedAddresses.map((address) => (
            <AddressCard key={address.id} address={address} />
          ))}
        </div>
      )}
    </div>
  )
}
