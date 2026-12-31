import {
  LayoutDashboard,
  Users,
  type LucideIcon,
  Tags,
  Mail,
  PackageIcon,
  MessageSquareIcon,
  Award,
  Megaphone,
  ShoppingBagIcon,
  FolderKanban,
  ShieldCheck,
  KeyRound,
  StoreIcon,
  UserIcon,
  PackageCheckIcon,
  DatabaseBackup,
  Settings,
  Headset,
  WalletCardsIcon,
  ReceiptText,
} from "lucide-react"
import { PERMISSIONS, AppPermission } from "@/lib/actions/role"
import { APP_ROUTES } from "@/lib/config/app-routes"

export interface SidebarItem {
  key: string
  label: string
  url: string
  icon: LucideIcon
  requiredPermission?: AppPermission
  items?: {
    key: string
    label: string
    url: string
    requiredPermission?: AppPermission
  }[]
  section: SidebarSection
  shortLabel?: string
}

export interface UserMenuItem {
  key: string
  label: string
  url: string
  icon: LucideIcon
  requiredPermissions?: AppPermission[]
}

export const SIDEBAR_SECTIONS = [
  "GENERAL",
  "SALES",
  "CATALOG",
  "CUSTOMERS",
  "ADMIN",
] as const

export type SidebarSection = (typeof SIDEBAR_SECTIONS)[number]

interface SidebarConfig {
  MAV_MAIN: SidebarItem[]
  NAV_USER: UserMenuItem[]
}

export const SIDEBAR_CONFIG: SidebarConfig = {
  MAV_MAIN: [
    {
      key: "overview",
      shortLabel: "SHORT_OVERVIEW",
      section: "GENERAL",
      label: "OVERVIEW",
      url: APP_ROUTES.DASHBOARD.OVERVIEW,
      icon: LayoutDashboard,
    },
    {
      key: "orders-management",
      shortLabel: "SHORT_ORDERS",
      section: "SALES",
      label: "ORDERS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.ORDERS,
      icon: ShoppingBagIcon,
      requiredPermission: PERMISSIONS.VIEW_ORDERS_DASHBOARD,
    },
    {
      key: "pos-credits-management",
      section: "SALES",
      label: "POS_CREDITS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.POS_CREDITS,
      icon: WalletCardsIcon,
      requiredPermission: PERMISSIONS.VIEW_POS_CREDITS_DASHBOARD,
    },
    {
      key: "invoices-management",
      shortLabel: "SHORT_INVOICES",
      section: "SALES",
      label: "INVOICES_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.INVOICES,
      icon: ReceiptText,
      requiredPermission: PERMISSIONS.VIEW_INVOICES_DASHBOARD,
    },
    {
      key: "categories-management",
      section: "CATALOG",
      label: "CATEGORIES_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.CATEGORIES,
      icon: Tags,
      requiredPermission: PERMISSIONS.VIEW_CATEGORIES_DASHBOARD,
    },
    {
      key: "brands-management",
      section: "CATALOG",
      label: "BRANDS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.BRANDS,
      icon: Award,
      requiredPermission: PERMISSIONS.VIEW_BRANDS_DASHBOARD,
    },
    {
      key: "promo-banners-management",
      section: "CATALOG",
      label: "PROMO_BANNERS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.PROMO_BANNERS,
      icon: Megaphone,
      requiredPermission: PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD,
    },
    {
      key: "products-management",
      shortLabel: "SHORT_PRODUCTS",
      section: "CATALOG",
      label: "PRODUCTS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.PRODUCTS,
      icon: PackageIcon,
      requiredPermission: PERMISSIONS.VIEW_PRODUCTS_DASHBOARD,
    },
    {
      key: "media-management",
      section: "CATALOG",
      label: "MEDIA_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.MEDIA,
      icon: FolderKanban,
      requiredPermission: PERMISSIONS.VIEW_MEDIA_DASHBOARD,
    },

    {
      key: "users-management",
      shortLabel: "SHORT_USERS",
      section: "CUSTOMERS",
      label: "USERS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.USERS,
      icon: Users,
      requiredPermission: PERMISSIONS.VIEW_USERS_DASHBOARD,
    },

    {
      key: "support-tickets",
      shortLabel: "SHORT_SUPPORT",
      section: "CUSTOMERS",
      label: "SUPPORT_TICKETS",
      url: APP_ROUTES.DASHBOARD.SUPPORT,
      icon: Headset,
      requiredPermission: PERMISSIONS.VIEW_SUPPORT_DASHBOARD,
    },
    {
      key: "reviews-management",
      section: "CUSTOMERS",
      label: "REVIEWS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.REVIEWS,
      icon: MessageSquareIcon,
      requiredPermission: PERMISSIONS.VIEW_REVIEWS_DASHBOARD,
    },
    {
      key: "newsletter-subscribers",
      section: "CUSTOMERS",
      label: "NEWSLETTER_SUBSCRIBERS",
      url: APP_ROUTES.DASHBOARD.NEWSLETTER_SUBSCRIBERS,
      icon: Mail,
      requiredPermission: PERMISSIONS.MANAGE_NEWSLETTER,
    },

    {
      key: "roles-and-permissions",
      section: "ADMIN",
      label: "ROLES_AND_PERMISSIONS",
      url: APP_ROUTES.DASHBOARD.TEAM.ROLES,
      icon: ShieldCheck,
      requiredPermission: PERMISSIONS.VIEW_ROLES_DASHBOARD,
    },
    {
      key: "staff-access",
      section: "ADMIN",
      label: "STAFF_ACCESS",
      url: APP_ROUTES.DASHBOARD.TEAM.STAFF_ACCESS,
      icon: KeyRound,
      requiredPermission: PERMISSIONS.VIEW_ROLES_DASHBOARD,
    },
    {
      key: "backups-management",
      section: "ADMIN",
      label: "BACKUPS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.BACKUPS,
      icon: DatabaseBackup,
      requiredPermission: PERMISSIONS.VIEW_BACKUPS_DASHBOARD,
    },
    {
      key: "settings-management",
      shortLabel: "SHORT_SETTINGS",
      section: "ADMIN",
      label: "SETTINGS_MANAGEMENT",
      url: APP_ROUTES.DASHBOARD.SETTINGS,
      icon: Settings,
      requiredPermission: PERMISSIONS.VIEW_SETTINGS_DASHBOARD,
    },
  ],

  NAV_USER: [
    {
      key: "store",
      label: "store",
      url: APP_ROUTES.HOME,
      icon: StoreIcon,
    },
    {
      key: "account",
      label: "account",
      url: APP_ROUTES.ACCOUNT,
      icon: UserIcon,
    },
    {
      key: "delivery-confirm",
      label: "deliveryConfirm",
      url: "/delivery/confirm",
      icon: PackageCheckIcon,
      requiredPermissions: [
        PERMISSIONS.UPDATE_ORDER,
        PERMISSIONS.MANAGE_ORDERS,
      ],
    },
  ],
}
