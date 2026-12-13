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
      <FieldDescription className="text-center">
        {prompt} <Link href={href}>{linkText}</Link>
      </FieldDescription>
    </Field>
  )
}
