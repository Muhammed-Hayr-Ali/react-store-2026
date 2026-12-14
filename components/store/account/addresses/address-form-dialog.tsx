"use client"

/**
 * @file components/store/account/addresses/address-form-dialog.tsx
 * @role Responsive address form container (Dialog on desktop, BottomSheet on mobile) with ScrollArea.
 * @inputs address?: AddressRow | null, defaultIsDefault?: boolean, trigger?: React.ReactNode
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { PlusIcon } from "lucide-react"

import type { AddressRow } from "@/lib/actions/addresses"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { AddressForm } from "./address-form-modal"
import { SCROLL_AREA } from "@/lib/config/app_config"

export interface AddressFormDialogProps {
  address?: AddressRow | null
  defaultIsDefault?: boolean
  trigger?: React.ReactNode
}

const slimPrimaryThumbClassName =
  "[&_[data-slot=scroll-area-thumb]]:bg-primary [&_[data-radix-scroll-area-thumb]]:bg-primary"

export function AddressFormDialog({
  address,
  defaultIsDefault = false,
  trigger,
}: AddressFormDialogProps) {
  const t = useTranslations("Addresses")
  const locale = useLocale()
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)

  const dir = locale === "ar" ? "rtl" : "ltr"
  const isEditing = Boolean(address?.id)

  const title = isEditing ? t("EDIT_MODAL_TITLE") : t("ADD_MODAL_TITLE")
  const description = isEditing
    ? t("EDIT_MODAL_DESCRIPTION")
    : t("ADD_MODAL_DESCRIPTION")

  const triggerNode = trigger ?? (
    <Button
      type="button"
      size="sm"
      className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
    >
      <PlusIcon className="size-3.5" />
      <span>{t("ADD_ADDRESS_BUTTON")}</span>
    </Button>
  )

  const formContent = (
    <AddressForm
      address={address}
      defaultIsDefault={defaultIsDefault}
      onSuccess={() => setOpen(false)}
      onCancel={() => setOpen(false)}
    />
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={setOpen}>
        <BottomSheetTrigger asChild>{triggerNode}</BottomSheetTrigger>

        <BottomSheetContent dir={dir} ariaLabel={title}>
          <BottomSheetHeader>
            <BottomSheetTitle className="text-base font-medium">
              {title}
            </BottomSheetTitle>
            <BottomSheetDescription className="text-xs">
              {description}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <BottomSheetBody className="p-0 shadow-none">
            <ScrollArea
              dir={dir}
              type="always"
              className={`h-[72dvh] max-h-[calc(90dvh-6.5rem)] ${SCROLL_AREA}`}
            >
              <div className="px-4 pt-3 pb-5">{formContent}</div>
              <ScrollBar
                orientation="vertical"
                className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
              />
            </ScrollArea>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{triggerNode}</DialogTrigger>

      <DialogContent
        dir={dir}
        className="gap-0 overflow-hidden p-0 text-start sm:max-w-2xl"
      >
        <DialogHeader className="border-b border-border/60 py-4 ps-6 pe-12 text-start">
          <DialogTitle className="text-base font-medium">{title}</DialogTitle>
          <DialogDescription className="text-xs">
            {description}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea
          dir={dir}
          className={`*:data-radix-scroll-area-viewport:max-h-[calc(90dvh-6rem)] *:data-[slot=scroll-area-viewport]:max-h-[calc(90dvh-6rem)] ${SCROLL_AREA}`}
        >
          <div className="px-6 py-5">{formContent}</div>
          <ScrollBar
            orientation="vertical"
            className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
          />
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}