/**
 * @file lib/actions/store/queries/get_category_tree_products.ts
 * @role تجلب منتجات التصنيف وكل التصنيفات المتفرعة منه، صفحة بصفحة، مع تخزين مؤقت.
 * @inputs categoryId: string, page: number = 1
 * @outputs Promise<ApiResult<CategoryTreeProducts>>
 */
"use server"

import { unstable_cache } from "next/cache"
import type { CategoryProduct, CategoryTreeProducts } from "./types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Tables } from "@/lib/database/supabase/database.types"

const PAGE_SIZE = 12
const MAX_PAGE = 1000
const REVALIDATE_SECONDS = 300

type ProductRow = Pick<
  Tables<"products">,
  "id" | "name" | "slug" | "price" | "compare_at_price" | "default_image_url"
> & {
  variants: Pick<
    Tables<"product_variants">,
    | "id"
    | "price"
    | "compare_at_price"
    | "sort_order"
    | "is_active"
    | "image_url"
  >[]
  reviews: Pick<Tables<"product_reviews">, "rating">[]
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
  // المتغير المعروض: أقل sort_order بين المتغيرات النشطة
  const variant = row.variants
  .filter((v) => v.is_active)
    .sort(
      (a, b) =>
        (a.sort_order ?? Number.MAX_SAFE_INTEGER) -
          (b.sort_order ?? Number.MAX_SAFE_INTEGER) ||
        a.id.localeCompare(b.id)
    )[0]

  // منتج له متغيرات كلها غير نشطة لا يُعرض
  if (!variant && row.variants.length > 0) return null

  // المنتج البسيط يعتمد على سعره الخاص
  const priced = variant ?? row

  const reviewCount = row.reviews.length
  const price = Number(priced.price)
  const compare = Number(priced.compare_at_price ?? 0)

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    variantId: variant?.id ?? null,
    priceInCents: price,
    compareAtPriceInCents: compare > price ? compare : null,
    imageUrl: variant?.image_url || row.default_image_url || null,
    imageAlt: row.name,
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

    // تصنيف جذر غير مفعّل أو غير موجود لا يعرض منتجات
    if (!categories.some((category) => category.id === rootCategoryId)) {
      return { products: [], hasNext: false }
    }

    const categoryIds = getCategoryTreeIds(rootCategoryId, categories)
    const from = (page - 1) * PAGE_SIZE

    // نحدد اسم العلاقة (FK) لتجنب التباس العلاقات في Supabase
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id, name, slug, price, compare_at_price, default_image_url,
        variants:product_variants!product_variants_product_id_fkey (
          id, price, compare_at_price, sort_order, is_active, image_url
        ),
        reviews:product_reviews!product_reviews_product_id_fkey ( rating )
      `
      )
      .in("category_id", categoryIds)
      .eq("is_active", true)
      .eq("reviews.is_approved", true)
      .order("created_at", { ascending: false })
      .order("id")
      // نطلب عنصراً إضافياً لمعرفة وجود صفحة تالية
      .range(from, from + PAGE_SIZE)

    if (error) throw new Error(error.message)

    const rows: ProductRow[] = data

    return {
      products: rows
        .slice(0, PAGE_SIZE)
        .map(toProduct)
        .filter((p): p is CategoryProduct => p !== null),
      hasNext: rows.length > PAGE_SIZE,
    }
  },
  ["categories-tree-products-v2"],
  { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAG.PRODUCTS, CACHE_TAG.CATEGORIES] }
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
      fieldErrors: { database: ["Could not load the products"] },
    }
  }
}
