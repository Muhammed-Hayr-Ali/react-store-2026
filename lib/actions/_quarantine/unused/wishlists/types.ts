/**
 * @file lib/actions/wishlists/types.ts
 * @role Implements WishlistProduct, WishlistFilterOptions (wishlists domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs WishlistProduct, WishlistFilterOptions, WishlistVariantRow, WishlistReviewRow, WishlistRelationRef, WishlistProductRow
 */
/** منتج قائمة الرغبات بعد التطبيع (نموذج عرض) */
export interface WishlistProduct {
  id: string
  name: string
  slug: string
  description?: string | null
  variantId: string | null
  price: number | null
  compareAtPrice?: number | null
  inStock: boolean
  imageUrl?: string | null
  imageAlt?: string | null
  rating: number
  reviewCount: number
  categoryId: string
  categoryName: string
  categoryNameAr: string
  categorySlug: string
  brandId: string
  brandName: string
  brandNameAr: string
  brandSlug: string
}

/** خيارات فلترة قائمة الرغبات */
export interface WishlistFilterOptions {
  activeOnly?: boolean
}

/** صف `product_variants` كما يُقرأ في استعلام المفضلة */
export interface WishlistVariantRow {
  id: string
  sku: string | null
  image_url: string | null
  price: number
  compare_at_price: number | null
  stock_quantity: number
  track_inventory: boolean
}

/** صف `product_reviews` المختصر لحساب متوسط التقييم */
export interface WishlistReviewRow {
  rating: number
}

/** مرجع علاقة (categories / brands) بعد التطبيع */
export interface WishlistRelationRef {
  id: string
  name: string
  name_ar: string | null
  slug: string
}

/** صف `products` الكامل كما يعود من استعلام المفضلة */
export interface WishlistProductRow {
  id: string
  name: string
  slug: string
  description: string | null
  default_image_url: string
  price: number
  compare_at_price: number | null
  stock_quantity: number
  track_inventory: boolean
  is_active: boolean
  product_variants: WishlistVariantRow[] | null
  product_reviews: WishlistReviewRow[] | null
  categories: WishlistRelationRef | WishlistRelationRef[] | null
  brands: WishlistRelationRef | WishlistRelationRef[] | null
}
