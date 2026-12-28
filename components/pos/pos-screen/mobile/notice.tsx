"use client"

import { Badge } from "@/components/ui/badge"
import type { PosController } from "../shared/use-pos-controller"

export function MobileNotice({ notice }: { notice: PosController["notice"] }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-48 z-60 flex justify-center px-4"
    >
      {notice && (
        <Badge
          variant="outline"
          className={`h-auto max-w-full bg-background px-4 py-2 text-base font-normal whitespace-normal ${
            notice.error ? "border-destructive text-destructive" : ""
          }`}
        >
          {notice.text}
        </Badge>
      )}
    </div>
  )
}
