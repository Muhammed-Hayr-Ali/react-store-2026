import type { Metadata } from "next"

 import { verifyUnsubscribeToken } from "@/lib/actions/newsletter/unsubscribe-token"
import { NewsletterUnsubscribeForm } from "@/components/store/newsletter/newsletter-unsubscribe-form"
import { getTranslations } from "next-intl/server"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"
 
export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
}



export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NewsletterUnsubscribe")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/newsletter/unsubscribe",
    noindex: true,
  })
}



interface NewsletterUnsubscribePageProps {
  searchParams: Promise<{ token?: string | string[] }>
}

export default async function NewsletterUnsubscribePage({
  searchParams,
}: NewsletterUnsubscribePageProps) {
  const { token: queryToken } = await searchParams
  const token = typeof queryToken === "string" ? queryToken : null
  const subscriber = token ? verifyUnsubscribeToken(token) : null

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-12">
      <NewsletterUnsubscribeForm
        token={subscriber ? token : null}
        email={subscriber?.email ?? null}
      />
    </main>
  )
}