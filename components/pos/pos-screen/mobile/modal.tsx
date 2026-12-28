"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet"

/** A full-height sheet from shadcn/ui. */

interface MobileModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function MobileModal({
  open,
  onClose,
  title,
  children,
}: MobileModalProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const onOpenChange = (next: boolean) => {
    if (!next) onClose()
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        aria-describedby={undefined}
        showCloseButton={false}
        side="bottom"
        className="gap-0 overflow-hidden data-[side=bottom]:h-dvh"
      >
        <div className="flex items-center justify-between gap-3 border-b py-2 ps-4 pe-2">
          <SheetTitle className="truncate text-base font-semibold">
            {title}
          </SheetTitle>
          <SheetClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("CLOSE")}
              className="size-11 rounded-full"
            >
              <X aria-hidden />
            </Button>
          </SheetClose>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  )
}
