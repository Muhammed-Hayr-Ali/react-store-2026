// ليست Server Action: الدالة تقرأ إعدادات داخلية بمفتاح الخدمة
import "server-only"

import { unstable_cache } from "next/cache"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"

import { CACHE_TAG } from "@/lib/config/app_config"
import { STORE_SETTING_KEYS, storeSettingsSchema } from "../schemas"
import type { StoreSettings } from "../types"
import { Database } from "@/lib/database/supabase/database.types"

export type FlatSettings = StoreSettings["general"] &
  StoreSettings["shipping"] &
  StoreSettings["credit"] &
  StoreSettings["pos"] &
  StoreSettings["inventory"] &
  Record<string, unknown>

const DEFAULT_TREE: StoreSettings = storeSettingsSchema.parse({
  general: {},
  shipping: {},
  credit: {},
  pos: {},
  inventory: {},
})

const DEFAULT_FLAT_SETTINGS: FlatSettings = {
  ...DEFAULT_TREE.general,
  ...DEFAULT_TREE.shipping,
  ...DEFAULT_TREE.credit,
  ...DEFAULT_TREE.pos,
  ...DEFAULT_TREE.inventory,
}

function createPublicReadClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    throw new Error("Missing Supabase URL or key for settings cache")
  }

  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * العمود value من نوع jsonb فيصل محللاً. نحلل النص فقط إن كان value_type
 * يدل على أنه خُزن نصاً، حتى لا يتحول رقم الهاتف مثلاً إلى رقم.
 */
function parseValue(value: unknown, valueType: string): unknown {
  if (value === null) return undefined // لتُطبق القيمة الافتراضية
  if (typeof value !== "string" || valueType === "string") return value

  const trimmed = value.trim()
  const shouldParse =
    valueType === "number" ||
    valueType === "boolean" ||
    trimmed.startsWith("{") ||
    trimmed.startsWith("[")
  if (!shouldParse) return value

  try {
    return JSON.parse(trimmed)
  } catch {
    return value
  }
}

/** يتحقق من كل قسم وحده، فلا تُسقط قيمة خاطئة بقية الأقسام. */
function parseSection<K extends keyof StoreSettings>(
  name: K,
  input: Record<string, unknown>
): StoreSettings[K] {
  const result = storeSettingsSchema.shape[name].safeParse(input)
  if (result.success) return result.data as StoreSettings[K]

  console.error(`[getSettings] invalid "${name}" settings`, result.error.issues)
  return DEFAULT_TREE[name]
}

function toCamelKey(key: string): string {
  const lastSegment = key.split(".").pop() ?? key
  return lastSegment.replace(/[-_]([a-z0-9])/gi, (_, ch: string) =>
    ch.toUpperCase()
  )
}

const getCachedFlatSettings = unstable_cache(
  async (): Promise<FlatSettings> => {
    const supabase = createPublicReadClient()
    const { data, error } = await supabase
      .from("store_settings")
      .select("key, value, value_type")

    // نرمي الخطأ حتى لا تُخزن القيم الافتراضية في الكاش
    if (error) throw error

    const byKey = new Map<string, unknown>()
    const flat: FlatSettings = { ...DEFAULT_FLAT_SETTINGS }

    for (const row of data) {
      const parsed = parseValue(row.value, row.value_type)
      byKey.set(row.key, parsed)
      flat[row.key] = parsed
      flat[toCamelKey(row.key)] = parsed
    }

    return {
      ...flat,
      ...parseSection("general", {
        defaultLocale: byKey.get(STORE_SETTING_KEYS.DEFAULT_LOCALE),
        siteName: byKey.get(STORE_SETTING_KEYS.SITE_NAME),
        siteDescription: byKey.get(STORE_SETTING_KEYS.SITE_DESCRIPTION),
        homeUrl: byKey.get(STORE_SETTING_KEYS.HOME_URL),
        storeAddress: byKey.get(STORE_SETTING_KEYS.STORE_ADDRESS),
        storePhone: byKey.get(STORE_SETTING_KEYS.STORE_PHONE),
      }),
      ...parseSection("shipping", {
        freeThresholdSyp: byKey.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_SYP),
        freeThresholdUsd: byKey.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_USD),
        defaultFeeSyp: byKey.get(STORE_SETTING_KEYS.DEFAULT_SHIPPING_FEE_SYP),
        minCreditBalanceForDefaultShipping: byKey.get(
          STORE_SETTING_KEYS.MIN_CREDIT_BALANCE_FOR_DEFAULT_SHIPPING
        ),
      }),
      ...parseSection("credit", {
        defaultMaxDebtLimit: byKey.get(STORE_SETTING_KEYS.DEFAULT_MAX_DEBT_LIMIT),
      }),
      ...parseSection("pos", {
        defaultCurrency: byKey.get(STORE_SETTING_KEYS.DEFAULT_CURRENCY),
        allowNegativeStock: byKey.get(STORE_SETTING_KEYS.ALLOW_NEGATIVE_STOCK),
        receiptFooter: byKey.get(STORE_SETTING_KEYS.RECEIPT_FOOTER),
      }),
      ...parseSection("inventory", {
        defaultLowStockThreshold: byKey.get(
          STORE_SETTING_KEYS.DEFAULT_LOW_STOCK_THRESHOLD
        ),
        autoArchiveOnZero: byKey.get(STORE_SETTING_KEYS.AUTO_ARCHIVE_ON_ZERO),
      }),
    }
  },
  ["store-settings-flat-v2"],
  { tags: [CACHE_TAG.SETTINGS] }
)

export type SettingsResult =
  | { success: true; data: FlatSettings }
  | { success: false; error: string }

/** مثل getSettings لكنها تعيد نص الخطأ بدل القيم الافتراضية. */
export async function getSettingsResult(): Promise<SettingsResult> {
  try {
    return { success: true, data: await getCachedFlatSettings() }
  } catch (error) {
    console.error("[getSettings] failed", error)
    // خطأ Supabase كائن عادي وليس Error، لكن له message
    const message = (error as { message?: string } | null)?.message
    return { success: false, error: message || String(error) }
  }
}

/** جلب جميع إعدادات المتجر، مع القيم الافتراضية عند الفشل. */
export async function getSettings(): Promise<FlatSettings> {
  const result = await getSettingsResult()
  return result.success ? result.data : { ...DEFAULT_FLAT_SETTINGS }
}
