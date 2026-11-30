/**
 * @file lib/actions/store/storefront-products/types.ts
 * @description Result types for storefront product listings and search.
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
