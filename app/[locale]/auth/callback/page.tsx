import { getTranslations } from "next-intl/server"

import { AuthBody } from "@/components/authentication/auth-body"
import { redirectIfAuthenticated } from "@/lib/actions/authentication/redirect-if-authenticated"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { AuthCallbackView } from "@/components/authentication/auth-callback-view"

interface CallbackPageProps {
  searchParams: Promise<{
    code?: string
    error?: string
    error_code?: string
    error_description?: string
  }>
}

export async function generateMetadata() {
  const t = await getTranslations("AuthCallback")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function CallbackPage({
  searchParams,
}: CallbackPageProps) {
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
