/**
 * @file lib/actions/products/index.ts
 * @role Public barrel for the products domain.
 */
// Mutations
export { createProduct } from "./mutations/create"
export type { CreateProductResult } from "./mutations/create"
export { updateProduct } from "./mutations/update"
export type { UpdateProductResult } from "./mutations/update"
export { deleteProduct } from "./mutations/delete"
export { duplicateProduct } from "./mutations/duplicate"
export type { DuplicateProductResult } from "./mutations/duplicate"

// Queries
export { getAdminProductsList } from "./queries/get-admin-products-list"
export { getAdminProductsSummary } from "./queries/get-admin-products-summary"
export { getProductForEditBySlug } from "./queries/get-product-for-edit-by-slug"

// Errors & i18n (domain-level only; assistant exports come from ./assistant)
// Errors & i18n (domain-level only; assistant exports come from ./assistant)
export {
  PRODUCT_ACTION_ERRORS,
  getProductActionError,
  type ProductActionError,
} from "./errors"
// Schemas
export {
  createProductSchema,
  updateProductSchema,
  productBaseSchema,
  productVariantSchema,
  productIdSchema,
  productSlugSchema,
} from "./schemas"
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

// Product assistant
export * from "./assistant"

// Types & SKU helpers
export type {
  AdminProductSummary,
  AdminProductsSummary,
  ProductComputedColumn,
  ProductCostSummary,
  ProductInsert,
  ProductRecord,
  ProductUpdate,
  ProductVariantComputedColumn,
  ProductVariantInsert,
  ProductVariantItem,
  ProductVariantRecord,
  ProductVariantUpdate,
  ProductVariantWritableFields,
  ProductWithRelations,
  ProductWritableFields,
} from "./types"
export { isStringAttributes, resolveProductImageUrl } from "./types"
export {
  generateDeterministicProductSku,
  generateDeterministicVariantSku,
  generateRandomSku,
} from "./sku"