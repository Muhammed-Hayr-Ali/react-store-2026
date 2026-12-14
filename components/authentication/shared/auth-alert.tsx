"use client"

import { AlertCircleIcon, XIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"

interface AuthAlertProps {
  message: string | null
  dismissLabel: string
  onDismiss: () => void
}

export function AuthAlert({ message, dismissLabel, onDismiss }: AuthAlertProps) {
  if (!message) return null

  return (
    <Alert variant="destructive" className="relative pe-10">
      <AlertCircleIcon className="size-4 shrink-0" />
      <AlertDescription className="text-destructive-foreground/90 text-xs">
        {message}
      </AlertDescription>
      <button
        type="button"
        onClick={onDismiss}
        className="absolute inset-e-3 top-2.5 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
      >
        <XIcon className="size-4" />
        <span className="sr-only">{dismissLabel}</span>
      </button>
    </Alert>
  )
}
