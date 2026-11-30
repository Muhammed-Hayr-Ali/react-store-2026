/**
 * @file lib/actions/store/queries/get-wishlist-products.ts
 * @description Retrieves the authenticated user's wishlist as a simplified list of products, resolving variant image first and falling back to product default_image_url, and supporting products without variants.
 */

"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "../../types/utils"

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

interface FilterOptions {
  activeOnly?: boolean
}

interface WishlistVariantRow {
  id: string
  sku: string | null
  image_url: string | null
  price: number
  compare_at_price: number | null
  stock_quantity: number
  track_inventory: boolean
}

interface WishlistReviewRow {
  rating: number
}

interface WishlistRelationRef {
  id: string
  name: string
  name_ar: string | null
  slug: string
}

interface WishlistProductRow {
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

function normalizeRelationRef(
  rel: WishlistRelationRef | WishlistRelationRef[] | null | undefined
): WishlistRelationRef | null {
  if (!rel) return null
  return Array.isArray(rel) ? (rel[0] ?? null) : rel
}

export async function getWishlistProducts(
  options: FilterOptions = {}
): Promise<ApiResult<WishlistProduct[]>> {
  const { activeOnly = true } = options

  const supabase = await createServerClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  let query = supabase
    .from("wishlists")
    .select(
      `
      id,
      product_id,
      created_at,
      products:product_id!inner (
        id,
        name,
        slug,
        description,
        default_image_url,
        price,
        compare_at_price,
        stock_quantity,
        track_inventory,
        is_active,
        product_variants (
          id,
          sku,
          image_url,
          price,
          compare_at_price,
          stock_quantity,
          track_inventory
        ),
        product_reviews (
          rating
        ),
        categories (
          id,
          name,
          name_ar,
          slug
        ),
        brands (
          id,
          name,
          name_ar,
          slug
        )
      )
    `
    )
    .eq("user_id", user.id)

  if (activeOnly) {
    query = query.eq("products.is_active", true)
  }

  query = query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })

  const { data: rows, error } = await query

  if (error) {
    console.error("[getWishlistProducts] Database query failed", {
      code: error.code,
      message: error.message,
    })
    console.error("[get-wishlist] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "FETCH_PRODUCTS_ERROR",
    }
  }

  const rawProducts: WishlistProductRow[] = (rows ?? [])
    .map((row) => row.products as WishlistProductRow | null)
    .filter((product): product is WishlistProductRow => product !== null)

  const data: WishlistProduct[] = rawProducts.map(
    (product: WishlistProductRow) => {
      const variants: WishlistVariantRow[] = Array.isArray(
        product.product_variants
      )
        ? product.product_variants
        : []
      const reviews: WishlistReviewRow[] = Array.isArray(
        product.product_reviews
      )
        ? product.product_reviews
        : []

      const reviewCount = reviews.length
      const rating =
        reviewCount > 0
          ? Number(
              (
                reviews.reduce(
                  (acc: number, curr: WishlistReviewRow) =>
                    acc + Number(curr.rating || 0),
                  0
                ) / reviewCount
              ).toFixed(1)
            )
          : 0

      const cheapestVariant: WishlistVariantRow | null =
        variants.length > 0
          ? variants.reduce(
              (prev: WishlistVariantRow, curr: WishlistVariantRow) =>
                Number(curr.price) < Number(prev.price) ? curr : prev
            )
          : null

      const effectivePrice = cheapestVariant
        ? Number(cheapestVariant.price)
        : Number(product.price)

      const effectiveCompareAtPrice = cheapestVariant
        ? cheapestVariant.compare_at_price != null
          ? Number(cheapestVariant.compare_at_price)
          : null
        : product.compare_at_price != null
          ? Number(product.compare_at_price)
          : null

      const inStock = cheapestVariant
        ? !cheapestVariant.track_inventory ||
          Number(cheapestVariant.stock_quantity) > 0
        : !product.track_inventory || Number(product.stock_quantity) > 0

      const imageUrl =
        cheapestVariant?.image_url || product.default_image_url || null

      const categoryRef = normalizeRelationRef(product.categories)
      const brandRef = normalizeRelationRef(product.brands)

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        variantId: cheapestVariant?.id ?? null,
        price: Number.isFinite(effectivePrice) ? effectivePrice : null,
        compareAtPrice: effectiveCompareAtPrice,
        inStock,
        imageUrl,
        imageAlt: product.name,
        rating,
        reviewCount,
        categoryId: categoryRef?.id ?? "",
        categoryName: categoryRef?.name ?? "",
        categoryNameAr: categoryRef?.name_ar ?? "",
        categorySlug: categoryRef?.slug ?? "",
        brandId: brandRef?.id ?? "",
        brandName: brandRef?.name ?? "",
        brandNameAr: brandRef?.name_ar ?? "",
        brandSlug: brandRef?.slug ?? "",
      }
    }
  )

  return { success: true, data }
}