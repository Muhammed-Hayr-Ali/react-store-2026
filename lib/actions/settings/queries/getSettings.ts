"use server"

import { unstable_cache } from "next/cache"

import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"

import {
  STORE_SETTING_KEYS,
  storeSettingsSchema,
} from "../schemas"
import type { StoreSettings } from "../types"

export type FlatSettings = StoreSettings["general"] &
  StoreSettings["shipping"] &
  StoreSettings["credit"] &
  StoreSettings["pos"] &
  StoreSettings["inventory"] &
  Record<string, unknown>

const DEFAULT_FLAT_SETTINGS: FlatSettings = (() => {
  const defaults = storeSettingsSchema.parse({
    general: {},
    shipping: {},
    credit: {},
    pos: {},
    inventory: {},
  })

  return {
    ...defaults.general,
    ...defaults.shipping,
    ...defaults.credit,
    ...defaults.pos,
    ...defaults.inventory,
  }
})()

function parseValue(value: unknown): unknown {
  if (typeof value !== "string") return value
  const trimmed = value.trim()
  if (!trimmed) return value
  if (
    trimmed.startsWith("{") ||
    trimmed.startsWith("[") ||
    trimmed.startsWith('"') ||
    trimmed === "true" ||
    trimmed === "false" ||
    trimmed === "null" ||
    !Number.isNaN(Number(trimmed))
  ) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return value
    }
  }
  return value
}

function toCamelKey(key: string): string {
  const lastSegment = key.split(".").pop() ?? key
  return lastSegment.replace(/[-_]([a-z0-9])/gi, (_, ch: string) =>
    ch.toUpperCase()
  )
}

const getCachedFlatSettings = unstable_cache(
  async (): Promise<FlatSettings> => {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("store_settings")
      .select("key, value")

    if (error || !data) {
      if (error) console.error("[getCachedFlatSettings] failed", error)
      return { ...DEFAULT_FLAT_SETTINGS }
    }

    const byKey = new Map<string, unknown>()
    const flat: FlatSettings = { ...DEFAULT_FLAT_SETTINGS }

    for (const row of data) {
      const parsed = parseValue(row.value)
      byKey.set(row.key, parsed)
      flat[row.key] = parsed
      flat[toCamelKey(row.key)] = parsed
    }

    const treeParsed = storeSettingsSchema.safeParse({
      general: {
        defaultLocale: byKey.get(STORE_SETTING_KEYS.DEFAULT_LOCALE),
        siteName: byKey.get(STORE_SETTING_KEYS.SITE_NAME),
        siteDescription: byKey.get(STORE_SETTING_KEYS.SITE_DESCRIPTION),
        homeUrl: byKey.get(STORE_SETTING_KEYS.HOME_URL),
        storeAddress: byKey.get(STORE_SETTING_KEYS.STORE_ADDRESS),
        storePhone: byKey.get(STORE_SETTING_KEYS.STORE_PHONE),
      },
      shipping: {
        freeThresholdSyp: byKey.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_SYP),
        freeThresholdUsd: byKey.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_USD),
        defaultFeeSyp: byKey.get(STORE_SETTING_KEYS.DEFAULT_SHIPPING_FEE_SYP),
        minCreditBalanceForDefaultShipping: byKey.get(
          STORE_SETTING_KEYS.MIN_CREDIT_BALANCE_FOR_DEFAULT_SHIPPING
        ),
      },
      credit: {
        defaultMaxDebtLimit: byKey.get(STORE_SETTING_KEYS.DEFAULT_MAX_DEBT_LIMIT),
      },
      pos: {
        defaultCurrency: byKey.get(STORE_SETTING_KEYS.DEFAULT_CURRENCY),
        allowNegativeStock: byKey.get(STORE_SETTING_KEYS.ALLOW_NEGATIVE_STOCK),
        receiptFooter: byKey.get(STORE_SETTING_KEYS.RECEIPT_FOOTER),
      },
      inventory: {
        defaultLowStockThreshold: byKey.get(
          STORE_SETTING_KEYS.DEFAULT_LOW_STOCK_THRESHOLD
        ),
        autoArchiveOnZero: byKey.get(STORE_SETTING_KEYS.AUTO_ARCHIVE_ON_ZERO),
      },
    })

    if (treeParsed.success) {
      return {
        ...flat,
        ...treeParsed.data.general,
        ...treeParsed.data.shipping,
        ...treeParsed.data.credit,
        ...treeParsed.data.pos,
        ...treeParsed.data.inventory,
      }
    }

    return flat
  },
  ["store-settings-flat"],
  { tags: [CACHE_TAG.SETTINGS] }
)

/** جلب جميع إعدادات المتجر (العامة والداخلية والمخصصة) في كائن مسطح واحد. */
export async function getSettings(): Promise<FlatSettings> {
  return getCachedFlatSettings()
}




// الاستخدام
// const settings = await getSettings()
// const threshold =
//   thresholdOverride !== undefined
//     ? Math.max(0, thresholdOverride)
//     : Math.max(
//         0,
//         settings.minCreditBalanceForDefaultShipping ??
//           FREE_SHIPPING_CREDIT_THRESHOLD
//       )