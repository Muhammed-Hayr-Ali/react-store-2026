import { z } from "zod"

export const STORE_SETTING_KEYS = {
  // General
  DEFAULT_LOCALE: "general.default_locale",
  SITE_NAME: "general.site_name",
  SITE_DESCRIPTION: "general.site_description",
  HOME_URL: "general.home_url",
  STORE_ADDRESS: "general.store_address",
  STORE_PHONE: "general.store_phone",

  // Shipping & Credit
  FREE_SHIPPING_THRESHOLD_SYP: "shipping.free_threshold_syp",
  FREE_SHIPPING_THRESHOLD_USD: "shipping.free_threshold_usd",
  DEFAULT_SHIPPING_FEE_SYP: "shipping.default_fee_syp",
  MIN_CREDIT_BALANCE_FOR_DEFAULT_SHIPPING:
    "shipping.min_credit_balance_for_default_shipping",
  DEFAULT_MAX_DEBT_LIMIT: "credit.default_max_debt_limit",

  // POS
  DEFAULT_CURRENCY: "pos.default_currency",
  ALLOW_NEGATIVE_STOCK: "pos.allow_negative_stock",
  RECEIPT_FOOTER: "pos.receipt_footer",

  // Inventory
  DEFAULT_LOW_STOCK_THRESHOLD: "inventory.default_low_stock_threshold",
  AUTO_ARCHIVE_ON_ZERO: "inventory.auto_archive_on_zero",
} as const

export const settingValueTypeSchema = z.enum([
  "string",
  "number",
  "boolean",
  "json",
])

export const storeSettingGroupSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9_-]+$/)

export const jsonValueSchema: z.ZodType<
  string | number | boolean | null | { [key: string]: unknown } | unknown[]
> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
)

export const storeSettingUpsertSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/),
  group_name: storeSettingGroupSchema.default("general"),
  value: jsonValueSchema,
  value_type: settingValueTypeSchema.default("json"),
  is_public: z.boolean().default(true),
  description: z.string().trim().max(500).nullable().optional(),
})

export const generalSettingsSchema = z.object({
  defaultLocale: z.enum(["ar", "en"]).default("ar"),
  siteName: z.string().trim().min(1).max(120).default("Marketna"),
  siteDescription: z
    .string()
    .trim()
    .max(300)
    .default("وجهتك الذكية لاحتياجاتك اليومية، حيث تجتمع الجودة والتنوع والسرعة"),
  homeUrl: z.string().trim().url().default("https://marketna.vercel.app"),
  storeAddress: z
    .string()
    .trim()
    .max(200)
    .default("منبج الحزاونة شارع العباس"),
  storePhone: z.string().trim().max(40).default("0992085010"),
})

export const shippingSettingsSchema = z.object({
  freeThresholdSyp: z.number().int().min(0).default(1500),
  freeThresholdUsd: z.number().int().min(0).default(0),
  defaultFeeSyp: z.number().int().min(0).default(0),
  minCreditBalanceForDefaultShipping: z.number().int().min(0).default(1000),
})

export const creditSettingsSchema = z.object({
  defaultMaxDebtLimit: z.number().int().min(0).default(1000),
})

export const posSettingsSchema = z.object({
  defaultCurrency: z.enum(["SYP", "USD"]).default("SYP"),
  allowNegativeStock: z.boolean().default(false),
  receiptFooter: z.string().trim().max(240).default("شكرا لزيارتكم"),
})

export const inventorySettingsSchema = z.object({
  defaultLowStockThreshold: z.number().int().min(0).default(0),
  autoArchiveOnZero: z.boolean().default(false),
})

export const storeSettingsSchema = z.object({
  general: generalSettingsSchema,
  shipping: shippingSettingsSchema,
  credit: creditSettingsSchema,
  pos: posSettingsSchema,
  inventory: inventorySettingsSchema,
})

export const storeSettingsBulkUpsertSchema = z
  .array(storeSettingUpsertSchema)
  .min(1)