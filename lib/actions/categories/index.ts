/**
 * @file lib/actions/categories/index.ts
 * @role Exposes the public category action API.
 * @inputs None (types/schemas/re-exports only).
 * @outputs createCategory, deleteCategory, updateCategory, getCategories, getCategoriesSummary
 */
// Mutations
export { createCategory } from "./mutations/create-category"
export { deleteCategory } from "./mutations/delete-category"
export { updateCategory } from "./mutations/update-category"

// Queries
export { getCategories } from "./queries/get-categories"
export { getCategoriesSummary } from "./queries/get-categories-summary"

// Types
export type {
  Category,
  CategoriesSummary,
} from "./types"
