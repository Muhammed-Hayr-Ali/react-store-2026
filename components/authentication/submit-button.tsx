import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

interface SubmitButtonProps {
  pending: boolean
  label: string
  pendingLabel: string
  disabled?: boolean
}

export function SubmitButton({ pending, label, pendingLabel, disabled }: SubmitButtonProps) {
  return (
    <Button type="submit" disabled={pending || disabled} className="h-10 w-full font-medium">
      {pending ? (
        <>
          <Spinner className="me-2 size-4" />
          <span>{pendingLabel}</span>
        </>
      ) : (
        label
      )}
    </Button>
  )
}
