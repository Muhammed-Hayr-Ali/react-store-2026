/**
 * @file components/store/latest-products/latest-products-grid.ts
 * @role Shared grid settings so the section and its skeleton always match.
 * @inputs None (no props).
 * @outputs Exported helpers/types.
 */

/** 8 منتجات تملأ الشبكة بالكامل على عمودين وعلى أربعة */
export const LATEST_PRODUCTS_LIMIT = 8

export const LATEST_PRODUCTS_GRID_CLASS =
  "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4"
