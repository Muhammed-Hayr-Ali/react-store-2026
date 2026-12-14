import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

interface SubmitButtonProps {
  pending: boolean
  label: string
  pendingLabel: string
  disabled?: boolean
}

export function SubmitButton({
  pending,
  label,
  pendingLabel,
  disabled,
}: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      className="relative h-10 w-full rounded-full bg-foreground px-11 text-xs font-semibold text-background hover:bg-foreground/90"
    >
      <span>{pending ? pendingLabel : label}</span>
      <span
        aria-hidden="true"
        className="absolute inset-e-1.5 flex size-7 items-center justify-center rounded-full bg-background text-foreground"
      >
        {pending ? (
          <Spinner className="size-3.5" />
        ) : (
          <ArrowRightIcon className="size-3.5 rtl:rotate-180" />
        )}
      </span>
    </Button>
  )
}
