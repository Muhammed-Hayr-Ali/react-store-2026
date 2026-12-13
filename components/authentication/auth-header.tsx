/**
 * @file components/authentication/auth-header.tsx
 * @role The single heading used by every auth view (optional status icon).
 */

import * as React from "react"

import { CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const TONES = {
  neutral: "bg-muted text-foreground",
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  destructive: "bg-destructive/10 text-destructive",
}

interface AuthHeaderProps {
  title: string
  description: string
  icon?: React.ReactNode
  tone?: keyof typeof TONES
}

export function AuthHeader({
  title,
  description,
  icon,
  tone = "neutral",
}: AuthHeaderProps) {
  return (
    <CardHeader className="flex flex-col items-center gap-2 px-6 text-center sm:px-8">
      {icon && (
        <div
          aria-hidden="true"
          className={cn(
            "mb-2 flex size-12 items-center justify-center rounded-full [&>svg]:size-6",
            TONES[tone]
          )}
        >
          {icon}
        </div>
      )}
      <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
        {title}
      </h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </CardHeader>
  )
}
