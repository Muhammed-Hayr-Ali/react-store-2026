/**
 * @file components/account/account-nav-config.ts
 * @role Navigation items configuration for the store account sidebar.
 * @inputs None
 * @outputs ACCOUNT_NAV_ITEMS, AccountNavItem
 */
import type { LucideIcon } from "lucide-react"
import {
  BellIcon,
  HeartIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  PackageIcon,
  TagIcon,
  UserIcon,
  UserShieldIcon,
} from "lucide-react"

import { APP_ROUTES } from "@/lib/config/app-routes"

export interface AccountNavItem {
  key: string
  labelKey:
    | "nav.profile"
    | "nav.orders"
    | "nav.wishlist"
    | "nav.addresses"
    | "nav.support"
    | "nav.coupons"
    | "nav.notifications"
    | "nav.protection_account"
  href: string
  icon: LucideIcon
  exact: boolean
}

export const ACCOUNT_NAV_ITEMS: readonly AccountNavItem[] = [
  {
    key: "profile",
    labelKey: "nav.profile",
    href: APP_ROUTES.ACCOUNT_SECTIONS.PROFILE,
    icon: UserIcon,
    exact: true,
  },
  {
    key: "orders",
    labelKey: "nav.orders",
    href: APP_ROUTES.ACCOUNT_SECTIONS.ORDERS,
    icon: PackageIcon,
    exact: false,
  },
  {
    key: "wishlist",
    labelKey: "nav.wishlist",
    href: APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS,
    icon: HeartIcon,
    exact: false,
  },
  {
    key: "addresses",
    labelKey: "nav.addresses",
    href: APP_ROUTES.ACCOUNT_SECTIONS.ADDRESSES,
    icon: MapPinIcon,
    exact: false,
  },
  {
    key: "support",
    labelKey: "nav.support",
    href: APP_ROUTES.ACCOUNT_SECTIONS.SUPPORT,
    icon: MessageSquareTextIcon,
    exact: false,
  },
  {
    key: "coupons",
    labelKey: "nav.coupons",
    href: APP_ROUTES.ACCOUNT_SECTIONS.COUPONS,
    icon: TagIcon,
    exact: false,
  },
  {
    key: "notifications",
    labelKey: "nav.notifications",
    href: APP_ROUTES.ACCOUNT_SECTIONS.NOTIFICATIONS,
    icon: BellIcon,
    exact: false,
  },
  {
    key: "protection_account",
    labelKey: "nav.protection_account",
    href: APP_ROUTES.ACCOUNT_SECTIONS.PROTECTION_ACCOUNT,
    icon: UserShieldIcon,
    exact: false,
  },
] as const
