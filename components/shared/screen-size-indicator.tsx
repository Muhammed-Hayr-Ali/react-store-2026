"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

// Tailwind breakpoints: each label is visible only inside its own range (pure CSS).
const BREAKPOINTS = [
  { label: "xs", className: "sm:hidden" },
  { label: "sm", className: "hidden sm:inline md:hidden" },
  { label: "md", className: "hidden md:inline lg:hidden" },
  { label: "lg", className: "hidden lg:inline xl:hidden" },
  { label: "xl", className: "hidden xl:inline 2xl:hidden" },
  { label: "2xl", className: "hidden 2xl:inline" },
]

function subscribe(callback: () => void) {
  window.addEventListener("resize", callback)
  return () => window.removeEventListener("resize", callback)
}

const getWidth = () => window.innerWidth
const getServerWidth = () => 0

interface ScreenSizeIndicatorProps {
  className?: string
  /** Show the indicator in production too. Default: development only. */
  showInProduction?: boolean
}

export function ScreenSizeIndicator({
  className,
  showInProduction = false,
}: ScreenSizeIndicatorProps) {
  const width = React.useSyncExternalStore(subscribe, getWidth, getServerWidth)

  if (!showInProduction && process.env.NODE_ENV === "production") return null

  return (
    <Badge
      variant="secondary"
      aria-hidden="true"
      dir="ltr"
      className={cn(
        "pointer-events-none fixed start-2 bottom-2 z-[9999] gap-1.5 font-mono text-xs tabular-nums shadow-md",
        className
      )}
    >
      <span className="font-bold">
        {BREAKPOINTS.map(({ label, className }) => (
          <span key={label} className={className}>
            {label}
          </span>
        ))}
      </span>
      {width > 0 && <span className="text-muted-foreground">{width}px</span>}
    </Badge>
  )
}
