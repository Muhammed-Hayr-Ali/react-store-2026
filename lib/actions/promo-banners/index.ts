/**
 * @file lib/actions/promo-banners/index.ts
 * @role Public barrel for the promo-banners domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs createPromoBanner, deletePromoBanner, togglePromoBannerStatus, updatePromoBanner, getAdminPromoBannersList
 */
export { createPromoBanner } from "./mutations/create-promo-banner"
export { deletePromoBanner } from "./mutations/delete-promo-banner"
export { togglePromoBannerStatus } from "./mutations/toggle-promo-banner-status"
export { updatePromoBanner } from "./mutations/update-promo-banner"
export { getAdminPromoBannersList } from "./queries/get-admin-promo-banners-list"
export type {
  AdminPromoBannerSummary,
  CreatePromoBannerValues,
  PromoBanner,
} from "./types"
export type {
  CreatePromoBannerInput,
  PromoBannerIdInput,
  TogglePromoBannerStatusInput,
  UpdatePromoBannerInput,
} from "./schemas"
