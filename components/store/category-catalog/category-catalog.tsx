/**
 * @file components/store/category-catalog/category-catalog.tsx
 * @role Server Component: يجلب التصنيف ومنتجاته عبر getCategoryCatalog ويعرض الشبكة والترقيم.
 */
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"
import { getCategoryCatalog } from "@/lib/actions/store/category-catalog"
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

interface CategoryCatalogProps {
  slug: string
  locale: string
  page?: number
}

export async function CategoryCatalog({
  slug,
  locale,
  page = 1,
}: CategoryCatalogProps) {
  const t = await getTranslations({
    locale,
    namespace: "categoryCatalog",
  })
  const isArabic = locale === "ar"
  const basePath = `/categories/${slug}`
  const retryHref = `/${locale}${basePath}?page=${page}`

  const catalogResult = await getCategoryCatalog(slug, page)
  if (!catalogResult.success) {
    return (
      <Message href={retryHref} action={t("retry")}>
        {t("error")}
      </Message>
    )
  }

  const { category, products, hasNext, page: currentPage } = catalogResult.data
  if (!category) notFound()

  const name = (isArabic && category.name_ar) || category.name
  const description =
    (isArabic && category.description_ar) || category.description

  return (
    <section aria-labelledby="category-catalog-title" className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {name}
        </h1>
        {description && (
          <p className="text-xs text-muted-foreground sm:text-sm">
            {description}
          </p>
        )}
      </header>

      {products.length === 0 ? (
        <Message>{t("empty")}</Message>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              noImageText={t("noImage")}
            />
          ))}
        </div>
      )}

      {(currentPage > 1 || hasNext) && (
        <nav
          aria-label={t("pagination")}
          className="flex items-center justify-center gap-4 py-6 text-sm"
        >
          {currentPage > 1 && (
            <Link
              href={`${basePath}?page=${currentPage - 1}`}
              className="rounded-full border px-4 py-2"
            >
              {t("previous")}
            </Link>
          )}
          <span className="text-muted-foreground">{currentPage}</span>
          {hasNext && (
            <Link
              href={`${basePath}?page=${currentPage + 1}`}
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
