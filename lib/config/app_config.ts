export const APP_NAME = "Marketna"
export const APP_VERSION = "v13.5.0"

export const APP_CONFIG = {
  NAME: APP_NAME,
  DESCRIPTION: `Marketna: Your smart destination for everyday essentials where quality, variety, and speed come together.`,
  URL: "https://marketna.vercel.app",
  ROBOTS: "index, follow",
  KEYWORDS: [
    "Marketna",
    "E-commerce",
    "Fresh Food",
    "Grocery",
    "Delivery Syria",
    "ماركتنا",
    "تسوق أونلاين",
    "توصيل سريع",
    "مواد غذائية",
  ],
  LOCALE: "ar_SYR",
  TWITTER_HANDLE: "@marketna",
  ICONS: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
}

export const COOKIES_KEYS = {
  LOGIN_METHOD: "login_method",
  CURRENCY: "app_currency",
  PRODUCT_MODE: "store_product_view_mode",
  VIEW_MODE: "view_mode",
  APP_THEME: "app_theme",
} as const

export const PRODUCT_MODE = {
  GRID: "grid",
  LIST: "list",
} as const

export const LOGIN_METHODS = {
  EMAIL: "email",
  GOOGLE: "google",
  PHONE: "phone",
} as const

export const CACHE_TAG = {
  CATEGORIES: "categories",
  BRANDS: "brands",
  PRODUCTS: "products",
  WISHLIST: "wishlist",
  CART: "cart",
  PROMO_BANNERS: "promo_banners",
  SETTINGS: "settings",
} as const

export const SUPPORTED_COUNTRIES = [
  {
    id: 215,
    name: "Syrian Arab Republic",
    name_ar: "الجمهورية العربية السورية",
    code: "+963",
    flag: "/images/flags/sy.png",
  },
  {
    id: 18,
    name: "Bahrain",
    name_ar: "البحرين",
    code: "+973",
    flag: "/images/flags/bh.png",
  },
  {
    id: 65,
    name: "Egypt",
    name_ar: "مصر",
    code: "+20",
    flag: "/images/flags/eg.png",
  },
  {
    id: 104,
    name: "Iraq",
    name_ar: "العراق",
    code: "+964",
    flag: "/images/flags/iq.png",
  },
  {
    id: 111,
    name: "Jordan",
    name_ar: "الأردن",
    code: "+962",
    flag: "/images/flags/jo.png",
  },
  {
    id: 117,
    name: "Kuwait",
    name_ar: "الكويت",
    code: "+965",
    flag: "/images/flags/kw.png",
  },
  {
    id: 121,
    name: "Lebanon",
    name_ar: "لبنان",
    code: "+961",
    flag: "/images/flags/lb.png",
  },
  {
    id: 124,
    name: "Libya",
    name_ar: "ليبيا",
    code: "+218",
    flag: "/images/flags/ly.png",
  },
  {
    id: 166,
    name: "Oman",
    name_ar: "عمان",
    code: "+968",
    flag: "/images/flags/om.png",
  },
  {
    id: 169,
    name: "Palestine",
    name_ar: "فلسطين",
    code: "+970",
    flag: "/images/flags/ps.png",
  },
  {
    id: 179,
    name: "Qatar",
    name_ar: "قطر",
    code: "+974",
    flag: "/images/flags/qa.png",
  },
  {
    id: 194,
    name: "Saudi Arabia",
    name_ar: "المملكة العربية السعودية",
    code: "+966",
    flag: "/images/flags/sa.png",
  },
  {
    id: 231,
    name: "United Arab Emirates",
    name_ar: "الإمارات العربية المتحدة",
    code: "+971",
    flag: "/images/flags/ae.png",
  },
  {
    id: 245,
    name: "Yemen",
    name_ar: "اليمن",
    code: "+967",
    flag: "/images/flags/ye.png",
  },
  {
    id: 225,
    name: "Turkey",
    name_ar: "تركيا",
    code: "+90",
    flag: "/images/flags/tr.png",
  },
] as const




export const FREE_SHIPPING_CREDIT_THRESHOLD = 1000
 
export const SHIPPING_CONFIG = {
  /** رسوم التوصيل الثابتة بالليرة السورية */
  FLAT_FEE: 150,
  /** الحد الأدنى للطلب للحصول على توصيل مجاني بالليرة السورية */
  FREE_SHIPPING_THRESHOLD: 1500,
} as const


export type SupportedCountry = (typeof SUPPORTED_COUNTRIES)[number]
export const FALLBACK_IMAGE_SRC = "/images/placeholder-product.svg"

export const STORE_CONTAINER = "mx-auto w-full max-w-7xl px-4.5"
export const SCROLL_AREA =
  " **:data-[slot=scroll-area-scrollbar]:w-1.5 **:data-[slot=scroll-area-scrollbar]:p-0 **:data-[slot=scroll-area-thumb]:bg-primary"
