/**
 * @file lib/actions/store/storefront-products/types.ts
 * @role Result types for storefront product listings and search.
 * @inputs None (types/schemas/re-exports only).
 * @outputs StorefrontProductsPage, StorefrontProductsResult
 */
import type { ApiResult } from "@/lib/actions/types/utils"
import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"

export interface StorefrontProductsPage {
  items: LatestProductsItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type StorefrontProductsResult = ApiResult<StorefrontProductsPage>
