/**
 * @file lib/actions/store/queries/types.ts
 * @role View types for the storefront category queries. Lives in `lib/actions`
 *       (not in `components/`) so the data layer never imports from the UI layer.
 * @inputs None (types only).
 * @outputs CategoryProduct, CategoryTreeProducts.
 */

/**
 * منتج معروض داخل صفحة تصنيف: المتغيّر المعروض، سعره، صورته، وتقييمه.
 * الأسماء camelCase لأنها نموذج عرض مُطبَّع، وليست صفوفاً خاماً.
 */
export interface CategoryProduct {
  id: string
  name: string
  slug: string
  /** null للمنتج البسيط الذي لا متغيرات له */
  variantId: string | null
  priceInCents: number
  compareAtPriceInCents: number | null
  imageUrl: string | null
  imageAlt: string
  rating: number
  reviewCount: number
}

/** نتيجة صفحة واحدة من منتجات تصنيف (هو وكل تصنيفاته المتفرعة) */
export interface CategoryTreeProducts {
  products: CategoryProduct[]
  hasNext: boolean
}
