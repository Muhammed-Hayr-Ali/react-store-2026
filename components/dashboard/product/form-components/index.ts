/**
 * @file components/dashboard/product/form-components/index.ts
 * @description Unified barrel export for all ProductForm sections, helpers, and shared controls.
 */

export * from "./types"
export {
  BarcodeScannerDialog,
  CurrencyPicker,
  PricingSummary,
  ProductFieldError,
} from "./shared-controls"
export { BasicInfoSection } from "./basic-info-section"
export { MediaSection } from "./media-section"
export { PricingSection } from "./pricing-section"
export { InventorySection } from "./inventory-section"
export { VariantAttributesManager } from "./variant-attributes-manager"
export { VariantCard } from "./variant-card"
export { VariantsSection } from "./variants-section"
export { SidebarSections } from "./sidebar-sections"