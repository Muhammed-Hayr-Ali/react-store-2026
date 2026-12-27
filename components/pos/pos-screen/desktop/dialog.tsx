"use client"

import type { ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

/** Centered dialog on the Radix primitive used by shadcn/ui. */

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

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          dir={dir}
          aria-describedby={undefined}
          className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-h-[80dvh] max-w-md -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border/70 bg-background text-foreground shadow-none outline-none"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border/70 py-2 ps-4 pe-2">
            <Dialog.Title className="truncate text-base font-semibold">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t("CLOSE")}
              className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
