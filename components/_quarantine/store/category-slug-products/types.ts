/**
 * @file components/store/category-slug-products/types.ts
 * @type مشترك
 * @description نوع المنتج المعروض في البطاقة. الأسعار بسنتات الدولار.
 */

export interface CategoryProduct {
  id: string
  name: string
  slug: string
  variantId: string
  priceInCents: number
  compareAtPriceInCents: number | null
  imageUrl: string | null
  imageAlt: string
  rating: number
  reviewCount: number
}
