/**
 * @file lib/actions/products/types.ts
 * @role Pure TypeScript type definitions and interfaces for the products domain,
 *       including the Voice Product Entry input/draft types inferred from Zod.
 * @inputs None (types only); `resolveProductImageUrl` takes the product image
 *         columns and an optional variant.
 * @outputs `CreateProductInput`, `UpdateProductInput`, `ParseVoiceProductInput`,
 *          `VoiceProductDraft`, the relational view types, and the
 *          `resolveProductImageUrl` / `isStringAttributes` helpers.
 */
// ============================================================================
// 1 & 2. أنواع الإدخال الرئيسية (Create & Update)
// ============================================================================
export type { CreateProductInput, UpdateProductInput } from "./schemas"

// ============================================================================
// 3. الإدخال الصوتي (Voice Product Entry)
// ============================================================================
// الأنواع مُعرَّفة في `schemas.ts` بجانب مخططاتها، وتُعاد تصديرها هنا حتى
// تستوردها الواجهة من مكان واحد.
export type {
  ParseVoiceProductInput,
  VoiceProductDraft,
} from "./schemas"

// ============================================================================
// Relational Entity Types (للاستخدام في الواجهات والمكونات Client/Server)
// ============================================================================

import type { Json, Tables } from "@/lib/database/supabase/database.types"

type ProductVariantColumns = Pick<
  Tables<"product_variants">,
  | "id"
  | "sku"
  | "name"
  | "attributes"
  | "image_url"
  | "barcode"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "track_inventory"
  | "low_stock_threshold"
  | "expiration_date"
  | "is_active"
  | "sort_order"
>

export type ProductVariantItem = Omit<ProductVariantColumns, "attributes"> & {
  attributes: Record<string, string>
}

export type ProductWithRelations = Tables<"products"> & {
  category: Pick<
    Tables<"categories">,
    "id" | "name" | "name_ar" | "slug" | "parent_id"
  > | null
  brand: Pick<
    Tables<"brands">,
    "id" | "name" | "name_ar" | "slug" | "image_url"
  > | null
  product_variants: ProductVariantItem[]
}

/**
 * Image to display: the variant's own image, otherwise the product default.
 * For display only. Do not save the result back into the variant.
 */
export function resolveProductImageUrl(
  product: Pick<Tables<"products">, "default_image_url">,
  variant?: Pick<Tables<"product_variants">, "image_url"> | null
): string {
  return variant?.image_url || product.default_image_url
}

/** Lightweight product data returned to the dashboard products table. */
export type AdminProductSummary = Pick<
  Tables<"products">,
  "id" | "name" | "slug" | "is_active"
> & {
  category_name: string | null
  brand_name: string | null
  nearest_expiration_date: string | null
  total_stock: number
  min_price: number
  max_price: number
}

export function isStringAttributes(
  value: Json | null
): value is Record<string, string> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  )
}

/** Aggregate counts displayed above the products dashboard table. */
export interface AdminProductsSummary {
  active: number
  lowStock: number
  expiringSoon: number
}
