/**
 * @file lib/actions/products/types.ts
 * @role TypeScript types, DB aliases, and display helpers for the products domain.
 */
export type {
  CreateProductFormInput,
  CreateProductInput,
  CreateProductOutput,
  UpdateProductFormInput,
  UpdateProductInput,
  UpdateProductOutput,
  ProductVariantFormInput,
  ProductVariantOutput,
  ProductIdInput,
  ProductSlugInput,
} from "./schemas"

export type {
  ParseProductAssistantInput,
  ProductAssistantDraft,
  ProductAssistantVariant,
} from "./assistant/schemas"

import type {
  Json,
  Tables,
  TablesInsert,
  TablesUpdate,
} from "@/lib/database/supabase/database.types"

export type PricingCurrency = "SYP" | "USD"

export type ProductRecord = Tables<"products">
export type ProductInsert = TablesInsert<"products">
export type ProductUpdate = TablesUpdate<"products">

export type ProductVariantRecord = Tables<"product_variants">
export type ProductVariantInsert = TablesInsert<"product_variants">
export type ProductVariantUpdate = TablesUpdate<"product_variants">

/**
 * Generated DB columns. They are readable (display/read DTOs below keep them)
 * but are `never` in Insert/Update and must not appear in mutation schemas.
 */
export type ProductComputedColumn = "unit_cost"
export type ProductVariantComputedColumn = "unit_cost"

/** Columns the client may write (excludes ids, timestamps and computed columns). */
export type ProductWritableFields = Omit<
  ProductRecord,
  ProductComputedColumn | "id" | "created_at" | "updated_at"
>
export type ProductVariantWritableFields = Omit<
  ProductVariantRecord,
  ProductVariantComputedColumn | "id"
>

type ProductVariantColumns = Pick<
  ProductVariantRecord,
  | "id"
  | "sku"
  | "name"
  | "attributes"
  | "image_url"
  | "barcode"
  | "price"
  | "compare_at_price"
  | "pack_cost"
  | "units_per_pack"
  | "unit_cost"
  | "stock_quantity"
  | "track_inventory"
  | "low_stock_threshold"
  | "expiration_date"
  | "is_active"
  | "sort_order"
>

export type ProductVariantItem = Omit<ProductVariantColumns, "attributes"> & {
  attributes: Record<string, string>
  pricing_currency?: PricingCurrency
}

export type ProductCostSummary = Pick<
  ProductRecord,
  | "id"
  | "price"
  | "compare_at_price"
  | "pack_cost"
  | "units_per_pack"
  | "unit_cost"
>

export type ProductWithRelations = ProductRecord & {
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

export function resolveProductImageUrl(
  product: Pick<ProductRecord, "default_image_url">,
  variant?: Pick<ProductVariantRecord, "image_url"> | null
): string {
  return variant?.image_url || product.default_image_url
}

export type AdminProductSummary = Pick<
  ProductRecord,
  "id" | "name" | "slug" | "is_active" | "default_image_url" | "created_at"
> & {
  category_name: string | null
  brand_name: string | null
  nearest_expiration_date: string | null
  total_stock: number
  is_low_stock: boolean
  min_price: number
  max_price: number
  pack_cost?: number | null
  units_per_pack?: number
  unit_cost?: number | null
  pricing_currency?: PricingCurrency
}

export function isStringAttributes(
  value: Json | null | undefined
): value is Record<string, string> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  )
}

export interface AdminProductsSummary {
  active: number
  lowStock: number
  expiringSoon: number
}