/**
 * @file lib/actions/products/index.ts
 * @role Public barrel for the products domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs Product mutations/queries, product Zod schemas, assistant APIs,
 *          and the create/update/assistant input + view types.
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

// Schemas
export {
  createProductSchema,
  updateProductSchema,
} from "./schemas"
export type {
  CreateProductInput,
  UpdateProductInput,
} from "./schemas"

// Product assistant
export * from "./assistant"

// Types
export type {
  AdminProductSummary,
  AdminProductsSummary,
  ProductVariantItem,
  ProductWithRelations,
} from "./types"
export { resolveProductImageUrl } from "./types"
