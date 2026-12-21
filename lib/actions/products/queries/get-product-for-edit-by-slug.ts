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
    is_imported,
    import_price_usd
  )
` as const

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

    productVariants.push({
      ...variant,
      attributes: variant.attributes ?? {},
    })
  }

  productVariants.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

  const product: ProductWithRelations = {
    ...(productData as Omit<ProductWithRelations, "product_variants">),
    product_variants: productVariants,
  }

  return { success: true, data: product }
}
