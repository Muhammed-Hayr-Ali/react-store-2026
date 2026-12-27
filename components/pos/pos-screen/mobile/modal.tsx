"use client"

import type { ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

/**
 * Dialog / bottom sheet on the Radix primitive used by shadcn/ui, so the close
 * label is translated and positioning follows the text direction.
 */

interface MobileModalProps {
  open: boolean
  onClose: () => void
  title: string
  variant: "dialog" | "sheet"
  children: ReactNode
}

const PLACEMENT = {
  dialog:
    "inset-x-4 top-1/2 mx-auto max-h-[80dvh] max-w-md -translate-y-1/2 rounded-2xl border border-border/70 shadow-none",
  sheet: "inset-x-0 bottom-0 h-[100dvh]",
} as const

export function MobileModal({
  open,
  onClose,
  title,
  variant,
  children,
}: MobileModalProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          dir={dir}
          aria-describedby={undefined}
          className={`fixed z-50 flex flex-col overflow-hidden bg-background text-foreground outline-none ${PLACEMENT[variant]}`}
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
