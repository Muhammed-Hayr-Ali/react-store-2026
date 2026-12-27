import type { ReactNode } from "react"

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
      className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}
