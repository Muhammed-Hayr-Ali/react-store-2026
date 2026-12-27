"use client"

import type { PosController } from "../shared/use-pos-controller"

export function MobileNotice({ notice }: { notice: PosController["notice"] }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-48 z-60 flex justify-center px-4"
    >
      {notice && (
        <p
          className={`rounded-full border bg-background px-4 py-2 text-base ${
            notice.error
              ? "border-destructive text-destructive"
              : "border-border/70"
          }`}
        >
          {notice.text}
        </p>
      )}
    </div>
  )
}
