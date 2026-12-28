"use client"

import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

interface PillProps {
  active: boolean
  onClick: () => void
  children: ReactNode
}

export function Pill({ active, onClick, children }: PillProps) {
  return (
    <Button
      type="button"
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full px-4 text-xs ${
        active ? "" : "text-muted-foreground"
      }`}
    >
      {children}
    </Button>
  )
}
