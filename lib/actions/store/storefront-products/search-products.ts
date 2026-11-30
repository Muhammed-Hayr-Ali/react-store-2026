/**
 * @file lib/actions/store/storefront-products/search-products.ts
 * @role Dedicated storefront search action: ILIKE on product name and SKU with strict pagination limits. Exposed publicly (no session required).
 * @inputs rawInput: SearchProductsInput
 * @outputs Promise<StorefrontProductsResult>
 */
import "server-only"

import {
  searchProductsSchema,
  type SearchProductsInput,
} from "./schemas"
import { getStorefrontProducts } from "./get-storefront-products"
import type { StorefrontProductsResult } from "./types"

export async function searchProducts(
  rawInput: SearchProductsInput
): Promise<StorefrontProductsResult> {
  const parsed = searchProductsSchema.safeParse(rawInput)
  if (!parsed.success) {
    return { success: false, error: "INVALID_PARAMETERS" }
  }

  return getStorefrontProducts({
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
    search: parsed.data.query,
    sort: "newest",
  })
}
