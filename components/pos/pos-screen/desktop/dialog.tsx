"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"

interface DesktopDialogProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function DesktopDialog({
  open,
  onClose,
  title,
  children,
}: DesktopDialogProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const onOpenChange = (next: boolean) => {
    if (!next) onClose()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        aria-describedby={undefined}
        showCloseButton={false}
        className="flex max-h-[80dvh] max-w-md flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <div className="flex items-center justify-between gap-3 border-b py-2 ps-4 pe-2">
          <DialogTitle className="truncate text-base font-semibold">
            {title}
          </DialogTitle>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("CLOSE")}
              className="size-11 rounded-full"
            >
              <X aria-hidden />
            </Button>
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  )
}
