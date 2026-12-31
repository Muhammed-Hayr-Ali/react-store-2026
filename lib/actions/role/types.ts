/**
 * @file lib/actions/role/types.ts
 * @role أنواع الأدوار والصلاحيات المستخدمة في النظام.
 * @inputs value: Json
 * @outputs string[] | null
 */
import type { Json, Tables } from "@/lib/database/supabase/database.types"

export const PERMISSIONS = {
  VIEW_DASHBOARD: "view_dashboard",

  // --- 1. Brands Management ---
  VIEW_BRANDS_DASHBOARD: "view_brands_dashboard",
  READ_BRANDS: "read_brands",
  CREATE_BRAND: "create_brand",
  UPDATE_BRAND: "update_brand",
  DELETE_BRAND: "delete_brand",
  MANAGE_BRANDS: "manage_brands",

  // --- 2. Categories Management ---
  VIEW_CATEGORIES_DASHBOARD: "view_categories_dashboard",
  READ_CATEGORIES: "read_categories",
  CREATE_CATEGORY: "create_category",
  UPDATE_CATEGORY: "update_category",
  DELETE_CATEGORY: "delete_category",
  MANAGE_CATEGORIES: "manage_categories",

  // --- Promotional Banners Management ---
  VIEW_PROMO_BANNERS_DASHBOARD: "view_promo_banners_dashboard",
  READ_PROMO_BANNERS: "read_promo_banners",
  CREATE_PROMO_BANNER: "create_promo_banner",
  UPDATE_PROMO_BANNER: "update_promo_banner",
  DELETE_PROMO_BANNER: "delete_promo_banner",
  MANAGE_PROMO_BANNERS: "manage_promo_banners",

  // --- 3. Products Management ---
  VIEW_PRODUCTS_DASHBOARD: "view_products_dashboard",
  READ_PRODUCTS: "read_products",
  CREATE_PRODUCT: "create_product",
  UPDATE_PRODUCT: "update_product",
  DELETE_PRODUCT: "delete_product",
  MANAGE_PRODUCTS: "manage_products",

  // --- 4. Wishlists Management ---
  VIEW_WISHLISTS_DASHBOARD: "view_wishlists_dashboard",
  READ_WISHLISTS: "read_wishlists",
  CREATE_WISHLIST: "create_wishlist",
  UPDATE_WISHLIST: "update_wishlist",
  DELETE_WISHLIST: "delete_wishlist",
  MANAGE_WISHLISTS: "manage_wishlists",

  // --- 5. Carts Management ---
  VIEW_CARTS_DASHBOARD: "view_carts_dashboard",
  READ_CARTS: "read_carts",
  CREATE_CART: "create_cart",
  UPDATE_CART: "update_cart",
  DELETE_CART: "delete_cart",
  MANAGE_CARTS: "manage_carts",

  // --- 6. Newsletter Management ---
  VIEW_NEWSLETTER_DASHBOARD: "view_newsletter_dashboard",
  READ_NEWSLETTER: "read_newsletter",
  CREATE_NEWSLETTER: "create_newsletter",
  UPDATE_NEWSLETTER: "update_newsletter",
  DELETE_NEWSLETTER: "delete_newsletter",
  MANAGE_NEWSLETTER: "manage_newsletter",

  // --- 7. Reviews Management ---
  VIEW_REVIEWS_DASHBOARD: "view_reviews_dashboard",
  READ_REVIEWS: "read_reviews",
  CREATE_REVIEW: "create_review",
  UPDATE_REVIEW: "update_review",
  DELETE_REVIEW: "delete_review",
  MANAGE_REVIEWS: "manage_reviews",

  // --- 8. Users Management ---
  VIEW_USERS_DASHBOARD: "view_users_dashboard",
  READ_USERS: "read_users",
  CREATE_USER: "create_user",
  UPDATE_USER: "update_user",
  DELETE_USER: "delete_user",
  MANAGE_USERS: "manage_users",

  // --- 9. Roles & Permissions Management ---
  VIEW_ROLES_DASHBOARD: "view_roles_dashboard",
  READ_ROLES: "read_roles",
  CREATE_ROLE: "create_role",
  UPDATE_ROLE: "update_role",
  DELETE_ROLE: "delete_role",
  MANAGE_ROLES: "manage_roles",

  // --- 10. Orders Management ---
  VIEW_ORDERS_DASHBOARD: "view_orders_dashboard",
  READ_ORDERS: "read_orders",
  UPDATE_ORDER: "update_order",
  DELETE_ORDER: "delete_order",
  MANAGE_ORDERS: "manage_orders",

  // --- 11. Media Management ---
  VIEW_MEDIA_DASHBOARD: "view_media_dashboard",
  READ_MEDIA: "read_media",
  CREATE_MEDIA: "create_media",
  UPDATE_MEDIA: "update_media",
  DELETE_MEDIA: "delete_media",
  MANAGE_MEDIA: "manage_media",

  // --- 12. Backup & Restore Management ---
  VIEW_BACKUPS_DASHBOARD: "view_backups_dashboard",
  EXPORT_BACKUP: "export_backup",
  RESTORE_BACKUP: "restore_backup",
  MANAGE_BACKUPS: "manage_backups",


  // --- 13. Support Tickets Management ---
  VIEW_SUPPORT_DASHBOARD: "view_support_dashboard",
  READ_SUPPORT_TICKETS: "read_support_tickets",
  REPLY_SUPPORT_TICKETS: "reply_support_tickets",
  CLOSE_SUPPORT_TICKETS: "close_support_tickets",
  MANAGE_SUPPORT_TICKETS: "manage_support_tickets",

// --- 14. Point of Sale (POS) Management ---
  VIEW_POS_DASHBOARD: "view_pos_dashboard",
  READ_POS_SALES: "read_pos_sales",
  CREATE_POS_SALE: "create_pos_sale",
  REFUND_POS_SALE: "refund_pos_sale",
  MANAGE_POS: "manage_pos",
  

  // --- 15. POS Credits Management ---
  VIEW_POS_CREDITS_DASHBOARD: "view_pos_credits_dashboard",
  READ_POS_CREDITS: "read_pos_credits",
  RECORD_POS_CREDIT_PAYMENT: "record_pos_credit_payment",
  UPDATE_POS_CREDIT_LIMIT: "update_pos_credit_limit",
  TOGGLE_POS_CREDIT_BLOCK: "toggle_pos_credit_block",
  RECORD_POS_CREDIT_ADJUSTMENT: "record_pos_credit_adjustment",
  MANAGE_POS_CREDITS: "manage_pos_credits",


  // --- 16. Invoices Management ---
  VIEW_INVOICES_DASHBOARD: "view_invoices_dashboard",
  READ_INVOICES: "read_invoices",
  EXPORT_INVOICES: "export_invoices",
  PRINT_INVOICES: "print_invoices",
  MANAGE_INVOICES: "manage_invoices",
  

  // --- 17. Settings Management ---
  VIEW_SETTINGS_DASHBOARD: "view_settings_dashboard",
  READ_SETTINGS: "read_settings",
  EXPORT_SETTINGS: "export_settings",
  IMPORT_SETTINGS: "import_settings",
  MANAGE_SETTINGS: "manage_settings",

  
} as const

export type AppPermission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

export type RoleRecord = Omit<Tables<"roles">, "permissions"> & {
  permissions: string[]
}

export function normalizeRolePermissions(value: Json): string[] | null {
  if (Array.isArray(value)) {
    const permissions = value.filter(
      (permission: Json): permission is string => typeof permission === "string"
    )
    return permissions.length === value.length ? permissions : null
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value)
    if (entries.every(([, enabled]) => typeof enabled === "boolean")) {
      return entries.flatMap(([permission, enabled]) =>
        enabled === true ? [permission] : []
      )
    }
  }

  return null
}

export function toRoleRecord(role: Tables<"roles">): RoleRecord | null {
  const permissions = normalizeRolePermissions(role.permissions)
  return permissions ? { ...role, permissions } : null
}