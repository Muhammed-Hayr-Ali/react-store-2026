/**
 * @file lib/actions/products/queries/get-product-for-edit-by-slug.ts
 * @role Retrieves the product details required by the edit form using its slug.
 * @inputs slug: string, options: GetProductOptions = {}
 * @outputs Promise<ApiResult<ProductWithRelations>>
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "../../types/utils"
import {
  isStringAttributes,
  type PricingCurrency,
  type ProductVariantItem,
  type ProductWithRelations,
} from "../types"
import { getProductActionError, type ProductActionError } from "../errors"

export interface GetProductOptions {
  activeOnly?: boolean
}

type ProductForEditResult =
  | { success: true; data: ProductWithRelations }
  | { success: false; error: ProductActionError }

const PRODUCT_EDIT_SELECT = `
  *,
  category:categories!products_category_id_fkey (
    id,
    name,
    name_ar,
    slug,
    parent_id
  ),
  brand:brands!products_brand_id_fkey (
    id,
    name,
    name_ar,
    slug,
    image_url
  ),
  product_variants (
    id,
    sku,
    name,
    image_url,
    barcode,
    price,
    compare_at_price,
    pack_cost,
    units_per_pack,
    unit_cost,
    stock_quantity,
    track_inventory,
    low_stock_threshold,
    expiration_date,
    is_active,
    sort_order,
    attributes,
    pricing_currency
  )
` as const

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

export async function getProductForEditBySlug(
  slug: string,
  options: GetProductOptions = {}
): Promise<ApiResult<ProductWithRelations>> {
  const denied = await requirePermission(PERMISSIONS.UPDATE_PRODUCT)
  if (denied) {
    return {
      success: false,
      error: getProductActionError(denied.error),
    } as ApiResult<ProductWithRelations>
  }

  const { activeOnly = false } = options
  const normalizedSlug = typeof slug === "string" ? slug.trim() : ""

  if (!normalizedSlug) {
    const failure: ProductForEditResult = {
      success: false,
      error: getProductActionError("INVALID_SLUG"),
    }
    return failure as ApiResult<ProductWithRelations>
  }

  const supabase = await createServerClient()

  let query = supabase
    .from("products")
    .select(PRODUCT_EDIT_SELECT)
    .eq("slug", normalizedSlug)
    .order("sort_order", {
      referencedTable: "product_variants",
      ascending: true,
    })

  if (activeOnly) {
    query = query.eq("is_active", true)
  }

  const { data: productData, error } = await query.maybeSingle()

  if (error) {
    console.error("[getProductForEditBySlug] Database query failed", {
      slug: normalizedSlug,
      code: error.code,
      message: error.message,
      pgDetails: error.details,
      hint: error.hint,
    })
    const failure: ProductForEditResult = {
      success: false,
      error: getProductActionError("FETCH_PRODUCT_ERROR"),
    }
    return failure as ApiResult<ProductWithRelations>
  }

  if (!productData) {
    const failure: ProductForEditResult = {
      success: false,
      error: getProductActionError("PRODUCT_NOT_FOUND"),
    }
    return failure as ApiResult<ProductWithRelations>
  }

  const rawVariants = Array.isArray(productData.product_variants)
    ? productData.product_variants
    : []

  const productVariants: ProductVariantItem[] = []
  for (const variant of rawVariants) {
    if (
      variant.attributes !== null &&
      !isStringAttributes(variant.attributes)
    ) {
      const failure: ProductForEditResult = {
        success: false,
        error: getProductActionError("FETCH_PRODUCT_ERROR"),
      }
      return failure as ApiResult<ProductWithRelations>
    }

    const row = variant as typeof variant & { pricing_currency?: unknown }
    const attributes: Record<string, string> = isStringAttributes(
      variant.attributes
    )
      ? variant.attributes
      : {}

    productVariants.push({
      id: row.id,
      sku: row.sku,
      name: row.name,
      attributes,
      image_url: row.image_url,
      barcode: row.barcode,
      price: row.price,
      compare_at_price: row.compare_at_price,
      pack_cost: row.pack_cost,
      units_per_pack: row.units_per_pack,
      unit_cost: row.unit_cost,
      stock_quantity: row.stock_quantity,
      track_inventory: row.track_inventory,
      low_stock_threshold: row.low_stock_threshold,
      expiration_date: row.expiration_date,
      is_active: row.is_active,
      sort_order: row.sort_order,
      pricing_currency: normalizePricingCurrency(row.pricing_currency),
    })
  }

  productVariants.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

  const productRow = productData as Omit<
    ProductWithRelations,
    "product_variants"
  > & {
    pricing_currency?: unknown
  }

  const product: ProductWithRelations = {
    ...productRow,
    pricing_currency: normalizePricingCurrency(productRow.pricing_currency),
    product_variants: productVariants,
  }

  return { success: true, data: product }
}