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
import { formatPhoneDisplay } from "@/lib/utils/phone"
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
import { StorageImage } from "@/components/shared/storage-image"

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

  const title = address.label || address.recipient_name
  const separator = locale === "ar" ? "، " : ", "
  const streetLine = [address.area, address.street_address]
    .filter(Boolean)
    .join(separator)
  const regionLine = [address.city, localizedCountry]
    .filter(Boolean)
    .join(separator)

  return (
    <article
      className={`flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-sm ${
        address.is_default
          ? "border-primary/40 ring-1 ring-primary/15"
          : "border-border/70"
      }`}
    >
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
              address.is_default
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <MapPinIcon className="size-5" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="truncate text-sm font-semibold text-foreground">
              {title}
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {matchedCountry && (
                  <StorageImage
                    src={matchedCountry.flag}
                    alt=""
                    width={16}
                    height={12}
                    nativeImg
                    unoptimized
                    className="h-3 w-4 shrink-0 rounded-xs object-cover"
                  />
                )}
                <span className="truncate">{regionLine}</span>
              </p>
              <span className="truncate">{regionLine}</span>
            </p>
          </div>

          {address.is_default && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {t("DEFAULT_BADGE")}
            </span>
          )}
        </div>

        <div className="space-y-0.5 text-sm leading-relaxed break-words text-foreground/90">
          <p>{streetLine}</p>
          {address.building_details && (
            <p className="text-xs text-muted-foreground">
              {address.building_details}
            </p>
          )}
        </div>

        <dl className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1.5">
            <dt>
              <UserIcon className="size-3.5" />
              <span className="sr-only">{t("RECIPIENT_NAME_LABEL")}</span>
            </dt>
            <dd className="truncate">{address.recipient_name}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>
              <PhoneIcon className="size-3.5" />
              <span className="sr-only">{t("PHONE_LABEL")}</span>
            </dt>
            <dd>
              <bdi dir="ltr">{formatPhoneDisplay(address.phone)}</bdi>
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3 py-2.5">
        <div className="flex items-center gap-1">
          <AddressFormDialog
            address={address}
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                className="h-8 w-fit px-3 text-xs"
              >
                <PencilIcon className="size-3.5" />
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
                variant="ghost"
                size="sm"
                disabled={isBusy}
                className="h-8 w-fit px-3 text-xs text-destructive hover:bg-destructive/5 hover:text-destructive"
              >
                {isDeleting ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <Trash2Icon className="size-3.5" />
                )}
                <span>{t("DELETE_BUTTON")}</span>
              </Button>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("DELETE_CONFIRM_TITLE")}</AlertDialogTitle>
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
                  {isDeleting && <Spinner className="size-3.5" />}
                  <span>{t("DELETE_CONFIRM_BUTTON")}</span>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {!address.is_default && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={handleSetDefault}
            className="ms-auto h-8 w-fit px-3 text-xs"
          >
            {isSettingDefault ? (
              <Spinner className="size-3.5" />
            ) : (
              <CheckCircle2Icon className="size-3.5" />
            )}
            <span>{t("SET_DEFAULT_BUTTON")}</span>
          </Button>
        )}
      </div>
    </article>
  )
}
