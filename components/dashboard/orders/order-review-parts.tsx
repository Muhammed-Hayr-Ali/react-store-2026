"use client"

/**
 * @file components/dashboard/orders/order-review-parts.tsx
 * @role Small shared pieces of the order review dialog: status select, copy button, receipt URL hook.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { CheckIcon, CopyIcon } from "lucide-react"

import { getOrderReceiptSignedUrl } from "@/lib/actions/orders"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// A compact select; labels come from `${labelPrefix}${OPTION}` or the raw option.
export function StatusSelect<T extends string>({
  value,
  options,
  labelPrefix,
  ariaLabel,
  disabled,
  className,
  onChange,
}: {
  value: T
  options: readonly T[]
  labelPrefix?: string
  ariaLabel: string
  disabled?: boolean
  className?: string
  onChange: (value: T) => void
}) {
  const t = useTranslations("OrdersManagement")

  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => onChange(next as T)}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          "h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none",
          className
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-2xl">
        {options.map((option) => (
          <SelectItem
            key={option}
            value={option}
            className="rounded-xl text-xs"
          >
            {labelPrefix ? t(`${labelPrefix}${option.toUpperCase()}`) : option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false)
  const timeoutRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      className="size-7 rounded-full bg-muted/60 hover:bg-muted"
      onClick={async () => {
        try {
          if (!navigator.clipboard?.writeText) return
          await navigator.clipboard.writeText(value)
          setCopied(true)
          if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current)
          }
          timeoutRef.current = window.setTimeout(() => setCopied(false), 1800)
        } catch {
          setCopied(false)
        }
      }}
    >
      {copied ? (
        <CheckIcon className="size-3.5 text-emerald-600" />
      ) : (
        <CopyIcon className="size-3.5" />
      )}
    </Button>
  )
}

// Fetches a signed URL for the stored receipt while the dialog is open.
export function useReceiptUrl(path: string | null, enabled: boolean) {
  const [state, setState] = React.useState<{
    path: string
    url: string | null
  } | null>(null)

  React.useEffect(() => {
    if (!enabled || !path) return

    let active = true
    void getOrderReceiptSignedUrl(path).then((res) => {
      if (active) setState({ path, url: res.success ? res.data : null })
    })

    return () => {
      active = false
    }
  }, [enabled, path])

  const ready = Boolean(path) && state?.path === path
  return { loading: Boolean(path) && !ready, url: ready ? state!.url : null }
}