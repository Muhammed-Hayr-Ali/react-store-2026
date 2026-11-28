/**
 * @file lib/actions/store/queries/get_category_tree_products.ts
 * @type Server Action
 * @description تجلب منتجات التصنيف وكل التصنيفات المتفرعة منه، صفحة بصفحة، مع تخزين مؤقت.
 */

"use server"

import { unstable_cache } from "next/cache"
import type { CategoryProduct } from "@/components/store/categories-slug-products/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createPublicServerClient } from "@/lib/database/supabase/public"

const PAGE_SIZE = 12
const MAX_PAGE = 1000
const REVALIDATE_SECONDS = 300

export type CategoryTreeProducts = {
  products: CategoryProduct[]
  hasNext: boolean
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

/** معرف التصنيف ومعرفات كل التصنيفات المتفرعة منه بكل المستويات. */
function getCategoryTreeIds(
  rootId: string,
  categories: { id: string; parent_id: string | null }[]
): string[] {
  const childrenByParent = new Map<string, string[]>()

  for (const { id, parent_id } of categories) {
    if (!parent_id) continue
    const children = childrenByParent.get(parent_id)
    if (children) children.push(id)
    else childrenByParent.set(parent_id, [id])
  }

  // Set تمنع التكرار اللانهائي إذا وجدت علاقة دائرية في البيانات
  const ids = new Set([rootId])

  // المرور على Set يشمل العناصر المضافة أثناء الحلقة
  for (const id of ids) {
    for (const childId of childrenByParent.get(id) ?? []) ids.add(childId)
  }

  return [...ids]
}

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
  async (rootCategoryId: string, page: number) => {
    const supabase = await createPublicServerClient()

    // كل التصنيفات المفعّلة، لبناء الشجرة بطلب واحد
    // التصنيف الفرعي غير المفعّل يُستبعد مع كل ما يتفرع منه
    const { data: categories, error: categoriesError } = await supabase
      .from("categories")
      .select("id, parent_id")
      .eq("is_active", true)

    if (categoriesError) throw new Error(categoriesError.message)

    const categoryIds = getCategoryTreeIds(rootCategoryId, categories ?? [])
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
      .in("category_id", categoryIds)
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
  ["categories-tree-products"],
  { revalidate: REVALIDATE_SECONDS, tags: ["products", "categories"] }
)

export async function getCategoryTreeProducts(
  categoryId: string,
  page: number = 1
): Promise<ApiResult<CategoryTreeProducts>> {
  // الدالة Server Action ويمكن استدعاؤها من المتصفح، لذلك نتحقق من المدخلات
  const safePage =
    Number.isInteger(page) && page > 0 && page <= MAX_PAGE ? page : 1

  try {
    return { success: true, data: await fetchProducts(categoryId, safePage) }
  } catch (error: unknown) {
    console.error("getCategoryTreeProducts:", error)
    return {
      success: false,
      error: "GET_PRODUCTS_ERROR",
      details: { database: ["Could not load the products"] },
    }
  }
}
