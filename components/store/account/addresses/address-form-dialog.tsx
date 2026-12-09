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
import { ScrollArea } from "@/components/ui/scroll-area"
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

export interface AddressFormDialogProps {
  address?: AddressRow | null
  defaultIsDefault?: boolean
  trigger?: React.ReactNode
}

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
      <PlusIcon className="me-1.5 size-3.5" />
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

        <BottomSheetContent
          dir={dir}
          ariaLabel={title}
          className="flex max-h-[92dvh] flex-col"
        >
          <BottomSheetHeader className="shrink-0">
            <BottomSheetTitle className="font-normal">{title}</BottomSheetTitle>
            <BottomSheetDescription className="text-xs">
              {description}
            </BottomSheetDescription>
          </BottomSheetHeader>

          <BottomSheetBody className="min-h-0 flex-1 overflow-hidden p-0">
            <ScrollArea dir={dir} className="h-full">
              <div className="px-4 pt-2 pb-8">{formContent}</div>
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
        className="gap-0 p-0 text-start sm:max-w-2xl"
      >
        <DialogHeader className="border-b border-border/60 px-6 py-4 text-start">
          <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-xs">
            {description}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea dir={dir} className="max-h-[80vh]">
          <div className="px-6 py-5">{formContent}</div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}