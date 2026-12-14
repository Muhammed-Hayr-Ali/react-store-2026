import { Field, FieldDescription } from "@/components/ui/field"
import { Link } from "@/i18n/navigation"

/** "Already have an account? Sign in" line. */
export function AuthSwitchLink({
  prompt,
  linkText,
  href,
}: {
  prompt: string
  linkText: string
  href: string
}) {
  return (
    <Field>
      <FieldDescription className="text-center text-xs text-foreground">
        {prompt}{" "}
        <Link href={href} className="font-semibold">
          {linkText}
        </Link>
      </FieldDescription>
    </Field>
  )
}
