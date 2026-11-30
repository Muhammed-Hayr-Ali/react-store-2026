/**
 * @file components/store/category-products/types.ts
 * @role Type-only bridge for the canonical category product set. The view types
 * @inputs None (types only).
 * @outputs CategoryProduct, CategoryTreeProducts.
 *
 *       live in the data layer (`lib/actions/store/queries/types.ts`) so the grid
 *       and the query agree on one shape; this module re-exports them for
 *       co-located imports and keeps the folder layout consistent.
 */

export type {
  CategoryProduct,
  CategoryTreeProducts,
} from "@/lib/actions/store/queries/types"
