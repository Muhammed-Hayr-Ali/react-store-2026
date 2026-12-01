/**
 * @file lib/actions/products/index.ts
 * @role Public barrel for the products domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs Product mutations/queries, `parseProductAssistantDraft`, the Zod schemas,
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
export { parseProductAssistantDraft } from "./mutations/parse-product-assistant"
export { resolveProductAssistantReferences } from "./mutations/resolve-product-assistant-references"

// Queries
export { getAdminProductsList } from "./queries/get-admin-products-list"
export { getAdminProductsSummary } from "./queries/get-admin-products-summary"
export { getProductForEditBySlug } from "./queries/get-product-for-edit-by-slug"

// Schemas
export {
  createProductSchema,
  parseProductAssistantInputSchema,
  updateProductSchema,
  productAssistantDraftSchema,
} from "./schemas"
export type {
  CreateProductInput,
  ParseProductAssistantInput,
  UpdateProductInput,
  ProductAssistantDraft,
  ProductAssistantVariant,
} from "./schemas"

// Types
export type {
  AdminProductSummary,
  AdminProductsSummary,
  ProductVariantItem,
  ProductWithRelations,
} from "./types"
export { resolveProductImageUrl } from "./types"
