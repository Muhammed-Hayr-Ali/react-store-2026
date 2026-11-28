/**
 * @file components/store/product-grid/retry-button.tsx
 * @type Client Component
 * @description زر إعادة المحاولة: يعيد تحميل بيانات السيرفر أو ينفّذ دالة مخصصة.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { RotateCcwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface RetryButtonProps {
  label: string
  onRetry?: () => void
}

export function RetryButton({ label, onRetry }: RetryButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  return (
    <Button
      type="button"
      disabled={isPending}
      onClick={onRetry ?? (() => startTransition(() => router.refresh()))}
      className="gap-2 font-medium"
    >
      <RotateCcwIcon className={cn("size-4", isPending && "animate-spin")} />
      <span>{label}</span>
    </Button>
  )
}
