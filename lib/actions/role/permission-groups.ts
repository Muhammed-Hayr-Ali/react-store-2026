/**
 * @file lib/actions/role/permission-groups.ts
 * @role تنظيم وتصنيف الصلاحيات حسب النوع لجميع أقسام النظام.
 * @inputs None (types/schemas/re-exports only).
 * @outputs PERMISSION_GROUPS, PermissionGroup
 */
import { PERMISSIONS, AppPermission } from "./types"

export interface PermissionGroup {
  id: string
  label: string
  permissions: {
    key: AppPermission
    label: string
    description: string
  }[]
}

export const PERMISSION_GROUPS = [
  // ==========================================
  // 0. General Dashboard
  // ==========================================
  {
    id: "general_group",
    label: "general_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_DASHBOARD,
        label: "view_dashboard",
        description: "view_dashboard_desc",
      },
    ],
  },

  // ==========================================
  // 1. Brands Management
  // ==========================================
  {
    id: "brands_group",
    label: "brands_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_BRANDS_DASHBOARD,
        label: "view_brands_dashboard",
        description: "view_brands_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_BRANDS,
        label: "read_brands",
        description: "read_brands_desc",
      },
      {
        key: PERMISSIONS.CREATE_BRAND,
        label: "create_brand",
        description: "create_brand_desc",
      },
      {
        key: PERMISSIONS.UPDATE_BRAND,
        label: "update_brand",
        description: "update_brand_desc",
      },
      {
        key: PERMISSIONS.DELETE_BRAND,
        label: "delete_brand",
        description: "delete_brand_desc",
      },
      {
        key: PERMISSIONS.MANAGE_BRANDS,
        label: "manage_brands",
        description: "manage_brands_desc",
      },
    ],
  },

  // ==========================================
  // 2. Categories Management
  // ==========================================
  {
    id: "categories_group",
    label: "categories_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_CATEGORIES_DASHBOARD,
        label: "view_categories_dashboard",
        description: "view_categories_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_CATEGORIES,
        label: "read_categories",
        description: "read_categories_desc",
      },
      {
        key: PERMISSIONS.CREATE_CATEGORY,
        label: "create_category",
        description: "create_category_desc",
      },
      {
        key: PERMISSIONS.UPDATE_CATEGORY,
        label: "update_category",
        description: "update_category_desc",
      },
      {
        key: PERMISSIONS.DELETE_CATEGORY,
        label: "delete_category",
        description: "delete_category_desc",
      },
      {
        key: PERMISSIONS.MANAGE_CATEGORIES,
        label: "manage_categories",
        description: "manage_categories_desc",
      },
    ],
  },

  // ==========================================
  // 2.5 Promotional Banners Management
  // ==========================================
  {
    id: "promo_banners_group",
    label: "promo_banners_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD,
        label: "view_promo_banners_dashboard",
        description: "view_promo_banners_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_PROMO_BANNERS,
        label: "read_promo_banners",
        description: "read_promo_banners_desc",
      },
      {
        key: PERMISSIONS.CREATE_PROMO_BANNER,
        label: "create_promo_banner",
        description: "create_promo_banner_desc",
      },
      {
        key: PERMISSIONS.UPDATE_PROMO_BANNER,
        label: "update_promo_banner",
        description: "update_promo_banner_desc",
      },
      {
        key: PERMISSIONS.DELETE_PROMO_BANNER,
        label: "delete_promo_banner",
        description: "delete_promo_banner_desc",
      },
      {
        key: PERMISSIONS.MANAGE_PROMO_BANNERS,
        label: "manage_promo_banners",
        description: "manage_promo_banners_desc",
      },
    ],
  },

  // ==========================================
  // 3. Products Management
  // ==========================================
  {
    id: "products_group",
    label: "products_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_PRODUCTS_DASHBOARD,
        label: "view_products_dashboard",
        description: "view_products_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_PRODUCTS,
        label: "read_products",
        description: "read_products_desc",
      },
      {
        key: PERMISSIONS.CREATE_PRODUCT,
        label: "create_product",
        description: "create_product_desc",
      },
      {
        key: PERMISSIONS.UPDATE_PRODUCT,
        label: "update_product",
        description: "update_product_desc",
      },
      {
        key: PERMISSIONS.DELETE_PRODUCT,
        label: "delete_product",
        description: "delete_product_desc",
      },
      {
        key: PERMISSIONS.MANAGE_PRODUCTS,
        label: "manage_products",
        description: "manage_products_desc",
      },
    ],
  },

  // ==========================================
  // 4. Wishlists Management
  // ==========================================
  {
    id: "wishlists_group",
    label: "wishlists_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_WISHLISTS_DASHBOARD,
        label: "view_wishlists_dashboard",
        description: "view_wishlists_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_WISHLISTS,
        label: "read_wishlists",
        description: "read_wishlists_desc",
      },
      {
        key: PERMISSIONS.CREATE_WISHLIST,
        label: "create_wishlist",
        description: "create_wishlist_desc",
      },
      {
        key: PERMISSIONS.UPDATE_WISHLIST,
        label: "update_wishlist",
        description: "update_wishlist_desc",
      },
      {
        key: PERMISSIONS.DELETE_WISHLIST,
        label: "delete_wishlist",
        description: "delete_wishlist_desc",
      },
      {
        key: PERMISSIONS.MANAGE_WISHLISTS,
        label: "manage_wishlists",
        description: "manage_wishlists_desc",
      },
    ],
  },

  // ==========================================
  // 5. Carts Management
  // ==========================================
  {
    id: "carts_group",
    label: "carts_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_CARTS_DASHBOARD,
        label: "view_carts_dashboard",
        description: "view_carts_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_CARTS,
        label: "read_carts",
        description: "read_carts_desc",
      },
      {
        key: PERMISSIONS.CREATE_CART,
        label: "create_cart",
        description: "create_cart_desc",
      },
      {
        key: PERMISSIONS.UPDATE_CART,
        label: "update_cart",
        description: "update_cart_desc",
      },
      {
        key: PERMISSIONS.DELETE_CART,
        label: "delete_cart",
        description: "delete_cart_desc",
      },
      {
        key: PERMISSIONS.MANAGE_CARTS,
        label: "manage_carts",
        description: "manage_carts_desc",
      },
    ],
  },

  // ==========================================
  // 6. Newsletter Management
  // ==========================================
  {
    id: "newsletter_group",
    label: "newsletter_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_NEWSLETTER_DASHBOARD,
        label: "view_newsletter_dashboard",
        description: "view_newsletter_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_NEWSLETTER,
        label: "read_newsletter",
        description: "read_newsletter_desc",
      },
      {
        key: PERMISSIONS.CREATE_NEWSLETTER,
        label: "create_newsletter",
        description: "create_newsletter_desc",
      },
      {
        key: PERMISSIONS.UPDATE_NEWSLETTER,
        label: "update_newsletter",
        description: "update_newsletter_desc",
      },
      {
        key: PERMISSIONS.DELETE_NEWSLETTER,
        label: "delete_newsletter",
        description: "delete_newsletter_desc",
      },
      {
        key: PERMISSIONS.MANAGE_NEWSLETTER,
        label: "manage_newsletter",
        description: "manage_newsletter_desc",
      },
    ],
  },

  // ==========================================
  // 7. Reviews Management
  // ==========================================
  {
    id: "reviews_group",
    label: "reviews_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_REVIEWS_DASHBOARD,
        label: "view_reviews_dashboard",
        description: "view_reviews_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_REVIEWS,
        label: "read_reviews",
        description: "read_reviews_desc",
      },
      {
        key: PERMISSIONS.CREATE_REVIEW,
        label: "create_review",
        description: "create_review_desc",
      },
      {
        key: PERMISSIONS.UPDATE_REVIEW,
        label: "update_review",
        description: "update_review_desc",
      },
      {
        key: PERMISSIONS.DELETE_REVIEW,
        label: "delete_review",
        description: "delete_review_desc",
      },
      {
        key: PERMISSIONS.MANAGE_REVIEWS,
        label: "manage_reviews",
        description: "manage_reviews_desc",
      },
    ],
  },

  // ==========================================
  // 8. Users Management
  // ==========================================
  {
    id: "users_group",
    label: "users_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_USERS_DASHBOARD,
        label: "view_users_dashboard",
        description: "view_users_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_USERS,
        label: "read_users",
        description: "read_users_desc",
      },
      {
        key: PERMISSIONS.CREATE_USER,
        label: "create_user",
        description: "create_user_desc",
      },
      {
        key: PERMISSIONS.UPDATE_USER,
        label: "update_user",
        description: "update_user_desc",
      },
      {
        key: PERMISSIONS.DELETE_USER,
        label: "delete_user",
        description: "delete_user_desc",
      },
      {
        key: PERMISSIONS.MANAGE_USERS,
        label: "manage_users",
        description: "manage_users_desc",
      },
    ],
  },

  // ==========================================
  // 9. Roles & Permissions Management
  // ==========================================
  {
    id: "roles_group",
    label: "roles_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_ROLES_DASHBOARD,
        label: "view_roles_dashboard",
        description: "view_roles_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_ROLES,
        label: "read_roles",
        description: "read_roles_desc",
      },
      {
        key: PERMISSIONS.CREATE_ROLE,
        label: "create_role",
        description: "create_role_desc",
      },
      {
        key: PERMISSIONS.UPDATE_ROLE,
        label: "update_role",
        description: "update_role_desc",
      },
      {
        key: PERMISSIONS.DELETE_ROLE,
        label: "delete_role",
        description: "delete_role_desc",
      },
      {
        key: PERMISSIONS.MANAGE_ROLES,
        label: "manage_roles",
        description: "manage_roles_desc",
      },
    ],
  },

  // ==========================================
  // 10. Orders Management
  // ==========================================
  {
    id: "orders_group",
    label: "orders_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_ORDERS_DASHBOARD,
        label: "view_orders_dashboard",
        description: "view_orders_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_ORDERS,
        label: "read_orders",
        description: "read_orders_desc",
      },
      {
        key: PERMISSIONS.UPDATE_ORDER,
        label: "update_order",
        description: "update_order_desc",
      },
      {
        key: PERMISSIONS.DELETE_ORDER,
        label: "delete_order",
        description: "delete_order_desc",
      },
      {
        key: PERMISSIONS.MANAGE_ORDERS,
        label: "manage_orders",
        description: "manage_orders_desc",
      },
    ],
  },

  // ==========================================
  // 11. Media Management
  // ==========================================
  {
    id: "media_group",
    label: "media_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_MEDIA_DASHBOARD,
        label: "view_media_dashboard",
        description: "view_media_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_MEDIA,
        label: "read_media",
        description: "read_media_desc",
      },
      {
        key: PERMISSIONS.CREATE_MEDIA,
        label: "create_media",
        description: "create_media_desc",
      },
      {
        key: PERMISSIONS.UPDATE_MEDIA,
        label: "update_media",
        description: "update_media_desc",
      },
      {
        key: PERMISSIONS.DELETE_MEDIA,
        label: "delete_media",
        description: "delete_media_desc",
      },
      {
        key: PERMISSIONS.MANAGE_MEDIA,
        label: "manage_media",
        description: "manage_media_desc",
      },
    ],
  },

  // ==========================================
  // 12. Backup & Restore Management
  // ==========================================
  {
    id: "backups_group",
    label: "backups_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_BACKUPS_DASHBOARD,
        label: "view_backups_dashboard",
        description: "view_backups_dashboard_desc",
      },
      {
        key: PERMISSIONS.EXPORT_BACKUP,
        label: "export_backup",
        description: "export_backup_desc",
      },
      {
        key: PERMISSIONS.RESTORE_BACKUP,
        label: "restore_backup",
        description: "restore_backup_desc",
      },
      {
        key: PERMISSIONS.MANAGE_BACKUPS,
        label: "manage_backups",
        description: "manage_backups_desc",
      },
    ],
  },

  // ==========================================
  // 13. Support Tickets Management
  // ==========================================
  {
    id: "support_group",
    label: "support_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_SUPPORT_DASHBOARD,
        label: "view_support_dashboard",
        description: "view_support_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_SUPPORT_TICKETS,
        label: "read_support_tickets",
        description: "read_support_tickets_desc",
      },
      {
        key: PERMISSIONS.REPLY_SUPPORT_TICKETS,
        label: "reply_support_tickets",
        description: "reply_support_tickets_desc",
      },
      {
        key: PERMISSIONS.CLOSE_SUPPORT_TICKETS,
        label: "close_support_tickets",
        description: "close_support_tickets_desc",
      },
      {
        key: PERMISSIONS.MANAGE_SUPPORT_TICKETS,
        label: "manage_support_tickets",
        description: "manage_support_tickets_desc",
      },
    ],
  },


  // ==========================================
  // 14. Point of Sale (POS) Management
  // ==========================================
  {
    id: "pos_group",
    label: "pos_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_POS_DASHBOARD,
        label: "view_pos_dashboard",
        description: "view_pos_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_POS_SALES,
        label: "read_pos_sales",
        description: "read_pos_sales_desc",
      },
      {
        key: PERMISSIONS.CREATE_POS_SALE,
        label: "create_pos_sale",
        description: "create_pos_sale_desc",
      },
      {
        key: PERMISSIONS.REFUND_POS_SALE,
        label: "refund_pos_sale",
        description: "refund_pos_sale_desc",
      },
      {
        key: PERMISSIONS.MANAGE_POS,
        label: "manage_pos",
        description: "manage_pos_desc",
      },
    ],
  },


  // ==========================================
  // 15. POS Credits Management
  // ==========================================
  {
    id: "pos_credits_group",
    label: "pos_credits_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_POS_CREDITS_DASHBOARD,
        label: "view_pos_credits_dashboard",
        description: "view_pos_credits_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_POS_CREDITS,
        label: "read_pos_credits",
        description: "read_pos_credits_desc",
      },
      {
        key: PERMISSIONS.RECORD_POS_CREDIT_PAYMENT,
        label: "record_pos_credit_payment",
        description: "record_pos_credit_payment_desc",
      },
      {
        key: PERMISSIONS.UPDATE_POS_CREDIT_LIMIT,
        label: "update_pos_credit_limit",
        description: "update_pos_credit_limit_desc",
      },
      {
        key: PERMISSIONS.TOGGLE_POS_CREDIT_BLOCK,
        label: "toggle_pos_credit_block",
        description: "toggle_pos_credit_block_desc",
      },
      {
        key: PERMISSIONS.RECORD_POS_CREDIT_ADJUSTMENT,
        label: "record_pos_credit_adjustment",
        description: "record_pos_credit_adjustment_desc",
      },
      {
        key: PERMISSIONS.MANAGE_POS_CREDITS,
        label: "manage_pos_credits",
        description: "manage_pos_credits_desc",
      },
    ],
  },

// ==========================================
  // 16. Invoices Management
  // ==========================================
  {
    id: "invoices_group",
    label: "invoices_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_INVOICES_DASHBOARD,
        label: "view_invoices_dashboard",
        description: "view_invoices_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_INVOICES,
        label: "read_invoices",
        description: "read_invoices_desc",
      },
      {
        key: PERMISSIONS.EXPORT_INVOICES,
        label: "export_invoices",
        description: "export_invoices_desc",
      },
      {
        key: PERMISSIONS.PRINT_INVOICES,
        label: "print_invoices",
        description: "print_invoices_desc",
      },
      {
        key: PERMISSIONS.MANAGE_INVOICES,
        label: "manage_invoices",
        description: "manage_invoices_desc",
      },
    ],
  },



  // ==========================================
  // 17. Settings Management
  // ==========================================
  {
    id: "settings_group",
    label: "settings_group",
    permissions: [
      {
        key: PERMISSIONS.VIEW_SETTINGS_DASHBOARD,
        label: "view_settings_dashboard",
        description: "view_settings_dashboard_desc",
      },
      {
        key: PERMISSIONS.READ_SETTINGS,
        label: "read_settings",
        description: "read_settings_desc",
      },
      {
        key: PERMISSIONS.EXPORT_SETTINGS,
        label: "export_settings",
        description: "export_settings_desc",
      },
      {
        key: PERMISSIONS.IMPORT_SETTINGS,
        label: "import_settings",
        description: "import_settings_desc",
      },
      {
        key: PERMISSIONS.MANAGE_SETTINGS,
        label: "manage_settings",
        description: "manage_settings_desc",
      },
    ],
  },
  


] as const satisfies PermissionGroup[]
