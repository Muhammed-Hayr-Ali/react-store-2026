import { ShieldCheckIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { RoleForm } from "@/components/dashboard/roles/role-form"
import { getTranslations } from "next-intl/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "RolesManagement" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("CREATE_PAGE_META_TITLE"),
    description: t("CREATE_PAGE_META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "RolesManagement" })

  const canView = await hasPermission(PERMISSIONS.MANAGE_ROLES)

  if (!canView) {
    notFound()
  }

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      <div className="flex items-center gap-3 px-1 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
              <ShieldCheckIcon className="size-4" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
              {t("CREATE_PAGE_TITLE")}
            </h1>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t("CREATE_PAGE_DESCRIPTION")}
          </p>
        </div>
      </div>

      <RoleForm />
    </div>
  )
}