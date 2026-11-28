/**
 * @file components/store/product-grid/types.ts
 * @type مشترك
 * @description أنواع المنتج وطريقة العرض، وعدد المنتجات في كل صفحة.
 */

export const PRODUCTS_PAGE_SIZE = 12

export type ViewMode = "grid" | "list"

export interface SimpliProduct {
  id: string
  name: string
  slug: string
  description?: string | null
  variantId: string | null
  price: number | null
  compareAtPrice?: number | null
  imageUrl?: string | null
  imageAlt?: string | null
  rating: number
  reviewCount: number
  categoryId: string
  categorySlug: string
  brandId: string
  brandSlug: string
}
