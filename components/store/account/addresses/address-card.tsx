"use client"

/**
 * @file components/store/account/addresses/address-card.tsx
 * @role Client card displaying a saved delivery address with edit, delete, and set-default actions.
 * @inputs address: AddressRow
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import {
  deleteAddress,
  updateAddress,
  type AddressRow,
} from "@/lib/actions/addresses"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { SUPPORTED_COUNTRIES } from "@/lib/config/app_config"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { AddressFormDialog } from "./address-form-dialog"

interface AddressCardProps {
  address: AddressRow
}

const DEFAULT_COUNTRY = "Syrian Arab Republic"

export function AddressCard({ address }: AddressCardProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Addresses")
  const locale = useLocale()
  const router = useRouter()

  const [isSettingDefault, setIsSettingDefault] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  const isBusy = isSettingDefault || isDeleting
  const countryValue = address.country || DEFAULT_COUNTRY
  const matchedCountry = SUPPORTED_COUNTRIES.find(
    (c) => c.name === countryValue
  )
  const localizedCountry = matchedCountry
    ? locale === "ar"
      ? matchedCountry.name_ar
      : matchedCountry.name
    : countryValue

  async function handleSetDefault() {
    if (address.is_default || isBusy) return

    setIsSettingDefault(true)
    try {
      const result = await updateAddress(address.id, {
        label: address.label,
        recipient_name: address.recipient_name,
        phone: address.phone,
        country: countryValue,
        city: address.city,
        area: address.area,
        street_address: address.street_address,
        building_details: address.building_details,
        latitude: address.latitude,
        longitude: address.longitude,
        is_default: true,
      })

      if (!result.success) {
        toast.error(
          result.error
            ? tErrors(getActionErrorKey(result.error))
            : tErrors("GENERIC_ERROR")
        )
        return
      }

      toast.success(t("SET_DEFAULT_SUCCESS"))
      router.refresh()
    } catch {
      toast.error(tErrors("GENERIC_ERROR"))
    } finally {
      setIsSettingDefault(false)
    }
  }

  async function handleDelete(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    if (isDeleting) return

    setIsDeleting(true)
    try {
      const result = await deleteAddress(address.id)
      if (!result.success) {
        setDeleteDialogOpen(false)
        toast.error(
          result.error
            ? tErrors(getActionErrorKey(result.error))
            : tErrors("GENERIC_ERROR")
        )
        return
      }

      setDeleteDialogOpen(false)
      toast.success(t("DELETE_SUCCESS"))
      router.refresh()
    } catch {
      setDeleteDialogOpen(false)
      toast.error(tErrors("GENERIC_ERROR"))
    } finally {
      setIsDeleting(false)
    }
  }

  const locationLine = [address.city, address.area, address.street_address]
    .filter(Boolean)
    .join(" — ")

  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5 transition-colors hover:border-border">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            {address.label || address.recipient_name}
          </span>

          {address.is_default && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {t("DEFAULT_BADGE")}
            </span>
          )}
        </div>

        <div className="space-y-1.5 text-xs text-muted-foreground">
          <p className="flex items-center gap-2 text-foreground/90">
            <UserIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span>{address.recipient_name}</span>
          </p>

          <p className="flex items-center gap-2">
            <PhoneIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <bdi dir="ltr">{address.phone}</bdi>
          </p>

          <p className="flex items-center gap-2">
            {matchedCountry ? (
              <Image
                src={matchedCountry.flag}
                alt={matchedCountry.name}
                width={16}
                height={12}
                className="h-3 w-4 shrink-0 rounded-xs object-cover"
              />
            ) : (
              <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span>{localizedCountry}</span>
          </p>

          <p className="flex items-start gap-2 leading-relaxed">
            <MapPinIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span>{locationLine}</span>
          </p>

          {address.building_details && (
            <p className="ps-5.5 text-[11px] text-muted-foreground/80">
              {address.building_details}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <AddressFormDialog
            address={address}
            trigger={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                className="h-8 w-fit px-3 text-xs"
              >
                <PencilIcon className="me-1.5 size-3.5" />
                <span>{t("EDIT_BUTTON")}</span>
              </Button>
            }
          />

          <AlertDialog
            open={deleteDialogOpen}
            onOpenChange={(nextOpen) => {
              if (!isDeleting) setDeleteDialogOpen(nextOpen)
            }}
          >
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                className="h-8 w-fit px-3 text-xs text-destructive hover:bg-destructive/5 hover:text-destructive"
              >
                {isDeleting ? (
                  <Spinner className="me-1.5 size-3.5" />
                ) : (
                  <Trash2Icon className="me-1.5 size-3.5" />
                )}
                <span>{t("DELETE_BUTTON")}</span>
              </Button>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("DELETE_CONFIRM_TITLE")}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-xs">
                  {t("DELETE_CONFIRM_DESCRIPTION")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel
                  disabled={isDeleting}
                  className="h-9 px-4 text-xs"
                >
                  {t("DELETE_CANCEL_BUTTON")}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="h-9 px-4 text-xs"
                >
                  {isDeleting && <Spinner className="me-1.5 size-3.5" />}
                  <span>{t("DELETE_CONFIRM_BUTTON")}</span>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {!address.is_default && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={handleSetDefault}
            className="h-8 w-fit px-3 text-xs"
          >
            {isSettingDefault ? (
              <Spinner className="me-1.5 size-3.5" />
            ) : (
              <CheckCircle2Icon className="me-1.5 size-3.5" />
            )}
            <span>{t("SET_DEFAULT_BUTTON")}</span>
          </Button>
        )}
      </div>
    </div>
  )
}
