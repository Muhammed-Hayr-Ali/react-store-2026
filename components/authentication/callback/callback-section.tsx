/**
 * @file components/authentication/callback/callback-section.tsx
 * @role Server section: session guard, header and content.
 */

import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthCallbackView } from "./auth-callback-view"

export async function CallbackSection({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string
    error?: string
    error_code?: string
    error_description?: string
  }>
}) {
  await redirectIfAuthenticated({ allowPendingMfa: true })
  const { code, error, error_code, error_description } = await searchParams

  return (
    <AuthBody>
      <AuthCallbackView
        code={code}
        error={error_code ?? error}
        errorDescription={error_description}
      />
    </AuthBody>
  )
}
