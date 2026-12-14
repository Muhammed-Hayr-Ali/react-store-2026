/**
 * @file components/authentication/forgot-password/forgot-password-section.tsx
 * @role Server section: session guard, header and content.
 */

import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { ForgotPasswordForm } from "./forgot-password-form"

export async function ForgotPasswordSection() {
  await redirectIfAuthenticated()

  // The form owns its header because the success view replaces it.
  return <ForgotPasswordForm />
}
