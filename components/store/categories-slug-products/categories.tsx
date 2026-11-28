/**
 * @file components/store/categories/categories.tsx
 * @type Server Component
 * @description يجلب منتجات التصنيف الرئيسي وكل التصنيفات الفرعية التابعة له ويعرضها في شبكة مع التنقل بين الصفحات (صفحة "عرض الكل").
 */

import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"
import { getCategoryBySlug } from "@/lib/actions/store/queries/get_category_by_slug"
import { getCategoryTreeProducts } from "@/lib/actions/store/queries/get_category_tree_products"
import { ProductCard } from "./product-card"

function Message({
  children,
  href,
  action,
}: {
  children: string
  href?: string
  action?: string
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center">
      <p className="text-sm text-muted-foreground">{children}</p>
      {href && action && (
        <a href={href} className="text-sm font-medium text-primary underline">
          {action}
        </a>
      )}
    </div>
  )
}

// ==================== المكوّن الرئيسي ====================

interface CategoriesProps {
  slug: string
  locale: string
  page?: number
}

export async function Categories({ slug, locale, page = 1 }: CategoriesProps) {
  const t = await getTranslations({
    locale,
    namespace: "CategoryProducts",
  })
  const isArabic = locale === "ar"
  const basePath = `/categories/${slug}`
  const retryHref = `/${locale}${basePath}?page=${page}`

  const errorMessage = (
    <Message href={retryHref} action={t("retry")}>
      {t("error")}
    </Message>
  )

  const categoryResult = await getCategoryBySlug(slug)
  if (!categoryResult.success) return errorMessage

  const category = categoryResult.data
  if (!category) notFound()

  const productsResult = await getCategoryTreeProducts(category.id, page)
  if (!productsResult.success) return errorMessage

  const result = productsResult.data

  const name = (isArabic && category.name_ar) || category.name
  const description =
    (isArabic && category.description_ar) || category.description

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-foreground">{name}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </header>

      {result.products.length === 0 ? (
        <Message>{t("empty")}</Message>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {result.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              noImageText={t("noImage")}
            />
          ))}
        </div>
      )}

      {(page > 1 || result.hasNext) && (
        <nav
          aria-label={t("pagination")}
          className="flex items-center justify-center gap-4 py-6 text-sm"
        >
          {page > 1 && (
            <Link
              href={`${basePath}?page=${page - 1}`}
              className="rounded-full border px-4 py-2"
            >
              {t("previous")}
            </Link>
          )}
          <span className="text-muted-foreground">{page}</span>
          {result.hasNext && (
            <Link
              href={`${basePath}?page=${page + 1}`}
              className="rounded-full border px-4 py-2"
            >
              {t("next")}
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}
