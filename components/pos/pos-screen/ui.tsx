"use client"

/** Small shared building blocks. */
import { useState, type ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { Package, X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { StorageImage } from "@/components/shared/storage-image"


/* ───── Pill ───── */

interface PillProps {
  active: boolean
  onClick: () => void
  children: ReactNode
}

export function Pill({ active, onClick, children }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/70 bg-background text-muted-foreground hover:bg-muted/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}

/* ───── Product image ───── */

interface ProductImageProps {
  src: string | null
  sizes: string
}

/** Fills its `relative` parent. `unoptimized` accepts any remote image host. */
export function ProductImage({ src, sizes }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <span className="absolute inset-0 grid place-items-center">
        <Package aria-hidden className="size-5 text-muted-foreground" />
      </span>
    )
  }

  return (
    <StorageImage
      src={src}
      alt=""
      fill
      unoptimized
      sizes={sizes}
      className="object-contain p-2"
      onError={() => setFailedSrc(src)}
    />
  )
}

/* ───── Modal ───── */

/**
 * Dialog / bottom sheet on the Radix primitive used by shadcn/ui, so the close
 * label is translated and positioning follows the text direction.
 */

interface PosModalProps {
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

export function PosModal({
  open,
  onClose,
  title,
  variant,
  children,
}: PosModalProps) {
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