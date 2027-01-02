import { PackageIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getCategories, type Category } from "@/lib/actions/categories"
import { getBrands, type BrandRecord } from "@/lib/actions/brands"
import ProductForm from "@/components/dashboard/product/product-form"
import { getTranslations } from "next-intl/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"
import { getActionErrorKey } from "@/lib/actions/error-keys"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "ProductsManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("CREATE_PAGE_TITLE"),
    description: t("CREATE_PAGE_DESCRIPTION"),
  })
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const canView = await hasPermission(PERMISSIONS.CREATE_PRODUCT)

  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "ProductsManagement" })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const [resultCategories, resultBrands] = await Promise.all([
    getCategories({ includeInactive: true }),
    getBrands(),
  ])

  if (!resultCategories.success) {
    console.error("[product create page] Failed to load categories", {
      error: resultCategories.error,
      fieldErrors: resultCategories.fieldErrors,
    })
    throw new Error(errorT(getActionErrorKey(resultCategories.error)))
  }

  const categories: Category[] = resultCategories.data
  let brands: BrandRecord[] = []

  if (resultBrands.success && resultBrands.data) {
    brands = resultBrands.data
  }

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      <div className="flex items-center gap-3 px-1 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
              <PackageIcon className="size-4" />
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

      <ProductForm categories={categories} brands={brands} />
    </div>
  )
}