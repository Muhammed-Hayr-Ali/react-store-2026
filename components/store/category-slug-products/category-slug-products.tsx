/**
 * @file components/store/category-slug-products/category-slug-products.tsx
 * @type Server Component
 * @description مكوّن مستقل يجلب منتجات تصنيف حسب slug ويعرضها في شبكة مع التنقل بين الصفحات.
 */

import { cache } from "react"
import { unstable_cache } from "next/cache"
import { notFound } from "next/navigation"
import { Link } from "@/i18n/navigation"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { ProductCard } from "./product-card"
import type { CategoryProduct } from "./types"

const PAGE_SIZE = 12
const REVALIDATE_SECONDS = 300

// ==================== الأنواع ====================

interface CategoryRow {
  id: string
  name: string
  name_ar: string | null
  description: string | null
  description_ar: string | null
}

interface ProductRow {
  id: string
  name: string
  slug: string
  variants: {
    id: string
    price: number
    compare_at_price: number | null
    sort_order: number
  }[]
  images: {
    url: string
    alt_text: string | null
    is_primary: boolean
    sort_order: number
    variant_id: string | null
  }[]
  reviews: { rating: number }[]
}

// ==================== جلب البيانات ====================

const fetchCategory = unstable_cache(
  async (slug: string): Promise<CategoryRow | null> => {
    const supabase = await createPublicServerClient()

    const { data, error } = await supabase
      .from("categories")
      .select("id, name, name_ar, description, description_ar")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle()

    if (error) throw new Error(error.message)
    return data
  },
  ["category-by-slug"],
  { revalidate: REVALIDATE_SECONDS, tags: ["categories"] }
)

// cache: تمنع تكرار الطلب بين الميتا داتا والمكوّن في نفس الزيارة
export const getCategoryBySlug = cache((slug: string) => fetchCategory(slug))

function toProduct(row: ProductRow): CategoryProduct | null {
  // المتغير المعروض: الأقل في sort_order
  const variant = [...row.variants].sort(
    (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)
  )[0]
  if (!variant) return null

  // الصورة: صور المنتج العامة أو صور المتغير المعروض، والأساسية أولاً
  const image = row.images
    .filter((i) => i.variant_id === null || i.variant_id === variant.id)
    .sort(
      (a, b) =>
        Number(b.is_primary) - Number(a.is_primary) ||
        a.sort_order - b.sort_order
    )[0]

  const reviewCount = row.reviews.length
  const price = Number(variant.price)
  const compare = Number(variant.compare_at_price ?? 0)

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    variantId: variant.id,
    priceInCents: price,
    compareAtPriceInCents: compare > price ? compare : null,
    imageUrl: image?.url ?? null,
    imageAlt: image?.alt_text || row.name,
    rating: reviewCount
      ? row.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
      : 0,
    reviewCount,
  }
}

const fetchProducts = unstable_cache(
  async (categoryId: string, page: number) => {
    const supabase = await createPublicServerClient()
    const from = (page - 1) * PAGE_SIZE

    // نحدد اسم العلاقة (FK) لتجنب التباس العلاقات في Supabase
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id, name, slug,
        variants:product_variants!product_variants_product_id_fkey!inner (
          id, price, compare_at_price, sort_order
        ),
        images:product_images!product_images_product_id_fkey (
          url, alt_text, is_primary, sort_order, variant_id
        ),
        reviews:product_reviews!product_reviews_product_id_fkey ( rating )
      `
      )
      .eq("category_id", categoryId)
      .eq("is_active", true)
      .eq("variants.is_active", true)
      .eq("reviews.is_approved", true)
      .order("created_at", { ascending: false })
      .order("id")
      // نطلب عنصراً إضافياً لمعرفة وجود صفحة تالية
      .range(from, from + PAGE_SIZE)

    if (error) throw new Error(error.message)

    const rows = (data ?? []) as unknown as ProductRow[]

    return {
      products: rows
        .slice(0, PAGE_SIZE)
        .map(toProduct)
        .filter((p): p is CategoryProduct => p !== null),
      hasNext: rows.length > PAGE_SIZE,
    }
  },
  ["products-by-category-v2"],
  { revalidate: REVALIDATE_SECONDS, tags: ["products"] }
)

// ==================== النصوص ====================

const TEXT = {
  ar: {
    empty: "لا توجد منتجات",
    error: "تعذر تحميل المنتجات، حاول مرة أخرى",
    retry: "إعادة المحاولة",
    previous: "السابق",
    next: "التالي",
    noImage: "لا توجد صورة",
    pagination: "التنقل بين الصفحات",
  },
  en: {
    empty: "No products found",
    error: "Could not load products, please try again",
    retry: "Retry",
    previous: "Previous",
    next: "Next",
    noImage: "No image",
    pagination: "Pagination",
  },
}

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

interface CategorySlugProductsProps {
  slug: string
  locale: string
  page?: number
}

export async function CategorySlugProducts({
  slug,
  locale,
  page = 1,
}: CategorySlugProductsProps) {
  const isArabic = locale === "ar"
  const text = isArabic ? TEXT.ar : TEXT.en
  const basePath = `/category/${slug}`
  const retryHref = `/${locale}${basePath}?page=${page}`

  let category: CategoryRow | null
  let result: Awaited<ReturnType<typeof fetchProducts>>

  try {
    category = await getCategoryBySlug(slug)
    result = category
      ? await fetchProducts(category.id, page)
      : { products: [], hasNext: false }
  } catch (error) {
    console.error("CategorySlugProducts:", error)
    return (
      <Message href={retryHref} action={text.retry}>
        {text.error}
      </Message>
    )
  }

  // خارج try لأن notFound تعمل برمي استثناء
  if (!category) notFound()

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
        <Message>{text.empty}</Message>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {result.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              noImageText={text.noImage}
            />
          ))}
        </div>
      )}

      {(page > 1 || result.hasNext) && (
        <nav
          aria-label={text.pagination}
          className="flex items-center justify-center gap-4 py-6 text-sm"
        >
          {page > 1 && (
            <Link href={`${basePath}?page=${page - 1}`} className="rounded-full border px-4 py-2">
              {text.previous}
            </Link>
          )}
          <span className="text-muted-foreground">{page}</span>
          {result.hasNext && (
            <Link href={`${basePath}?page=${page + 1}`} className="rounded-full border px-4 py-2">
              {text.next}
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}
