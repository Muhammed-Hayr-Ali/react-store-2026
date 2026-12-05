/**
 * @file components/account/addresses/addresses-section.tsx
 * @role Server component that fetches the user's saved delivery addresses and renders the list or empty state.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { getTranslations } from "next-intl/server"
import { MapPinIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { getUserAddresses } from "@/lib/actions/addresses"
import { AddressFormModal } from "./address-form-modal"

export async function AddressesSection() {
  const t = await getTranslations("Addresses")

  const addressesResult = await getUserAddresses()
  const addresses = addressesResult.success ? addressesResult.data : []

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            {t("SUBTITLE")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
        </div>

        <AddressFormModal
          trigger={
            <Button className="w-fit rounded-xl">
              <PlusIcon className="size-4" />
              <span>{t("ADD_NEW")}</span>
            </Button>
          }
        />
      </div>

      {addresses.length === 0 ? (
        <Empty className="w-full rounded-2xl border border-dashed p-10 text-center">
          <EmptyHeader className="flex flex-col items-center">
            <EmptyMedia
              variant="icon"
              className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"
            >
              <MapPinIcon className="size-7 stroke-[1.5]" />
            </EmptyMedia>
            <EmptyTitle className="text-lg font-semibold tracking-tight text-foreground">
              {t("EMPTY_TITLE")}
            </EmptyTitle>
            <EmptyDescription className="mt-1.5 max-w-sm text-sm text-muted-foreground">
              {t("EMPTY_DESCRIPTION")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AddressFormModal
              trigger={
                <Button variant="outline" className="rounded-xl">
                  <PlusIcon className="size-4" />
                  <span>{t("ADD_NEW")}</span>
                </Button>
              }
            />
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="flex flex-col justify-between rounded-2xl border bg-card p-5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {address.label || address.recipient_name}
                  </span>
                  {address.is_default && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                      {t("DEFAULT_BADGE")}
                    </span>
                  )}
                </div>
                <p className="text-sm text-foreground/90">
                  {address.recipient_name}
                </p>
                <p className="text-sm text-muted-foreground" dir="ltr">
                  {address.phone}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[address.city, address.area, address.street_address]
                    .filter(Boolean)
                    .join("، ")}
                </p>
                {address.building_details && (
                  <p className="text-xs text-muted-foreground">
                    {address.building_details}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
