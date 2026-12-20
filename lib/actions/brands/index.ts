/**
 * @file lib/actions/brands/index.ts
 * @role Exposes the public brand action API, types, schemas, and errors.
 */
export { createBrand } from "./mutations/create-brand"
export { deleteBrand } from "./mutations/delete-brand"
export { updateBrand } from "./mutations/update-brand"
export { getBrands } from "./queries/get-brands"
export { getBrandsSummary } from "./queries/get-brands-summary"
export {
  getBrandsPageData,
  type BrandsPageData,
} from "./queries/get-brands-page-data"

export {
  BRANDS_ERROR_KEYS,
  BRANDS_I18N_NAMESPACE,
  getBrandsErrorKey,
  getBrandsErrorTranslationKey,
  isBrandsErrorKey,
  type BrandsErrorKey,
} from "./errors"
export type {
  BrandInsert,
  BrandRecord,
  BrandsSummary,
  BrandUpdate,
} from "./types"
export type {
  BrandFormValues as BrandInput,
  BrandIdInput,
  GetBrandsInput,
  UpdateBrandInput,
} from "./schemas"