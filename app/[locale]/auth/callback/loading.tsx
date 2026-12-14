/**
 * @file app/[locale]/auth/callback/loading.tsx
 */

import { AuthCallbackLoading } from "@/components/authentication/callback/auth-callback-view"
import { AuthBody } from "@/components/authentication/shared/auth-body"

export default function CallbackLoading() {
  return (
    <AuthBody>
      <AuthCallbackLoading />
    </AuthBody>
  )
}
