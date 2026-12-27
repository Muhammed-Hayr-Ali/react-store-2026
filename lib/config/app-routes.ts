/**
 * @file lib/config/app-routes.ts
 * @description Centralized application route definitions with uppercase keys.
 */

export const APP_ROUTES = {
  HOME: "/",
  BANNED: "/banned",
  EXPLORE: "/explore",
  PRODUCTS: "/products",
  SEARCH: "/search",
  CART: "/shop-cart",
  CHECKOUT: "/checkout",
  FILTER: "/filter",
  ACCOUNT: "/account",
  POS: "/pos",
  ACCOUNT_SECTIONS: {
    PROFILE: "/account",
    ORDERS: "/account/orders",
    WISHLISTS: "/account/wishlists",
    ADDRESSES: "/account/addresses",
    SUPPORT: "/account/support",
    COUPONS: "/account/coupons",
    NOTIFICATIONS: "/account/notifications",
    PROTECTION_ACCOUNT: "/account/protection_account",
  },
  TERMS: "/terms",
  PRIVACY: "/privacy",
  NEWSLETTER_UNSUBSCRIBE: "/unsubscribe",
  CATEGORIES: "/categories",
  CATEGORY: "/category",
  COLLECTIONS: {
    NEWEST: "/explore?sort=newest",
    FEATURED: "/explore?featured=true",
    OFFERS: "/explore?offers=true",
  },
  AUTH: {
    GET_STARTED: "/auth/signup",
    LOGIN: "/auth/login",
    SIGNUP: "/auth/signup",
    FORGOT_PASSWORD: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
    CALLBACK: "/auth/callback",
  },
  DASHBOARD: {
    OVERVIEW: "/dashboard",
    ORDERS: "/dashboard/orders",
    CATEGORIES: "/dashboard/categories",
    BRANDS: "/dashboard/brands",
    PROMO_BANNERS: "/dashboard/promo-banners",
    PRODUCTS: "/dashboard/products",
    MEDIA: "/dashboard/media",
    REVIEWS: "/dashboard/reviews",
    USERS: "/dashboard/users",
    SUPPORT: "/dashboard/support",
    NEWSLETTER_SUBSCRIBERS: "/dashboard/newsletter",
    TEAM: {
      ROLES: "/dashboard/team/roles",
      CREATE_ROLES: "/dashboard/team/roles/create",
      STAFF_ACCESS: "/dashboard/team/staff-access",
    },
    BACKUPS: "/dashboard/backups",
  },
} as const
