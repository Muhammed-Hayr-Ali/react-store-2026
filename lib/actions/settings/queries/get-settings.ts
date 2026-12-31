"use server"

import { unstable_cache } from "next/cache"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"

import {
  STORE_SETTING_KEYS,
  storeSettingsSchema,
} from "../schemas"
import type {
  SettingValueType,
  SettingsActionResult,
  StoreSettingItem,
  StoreSettings,
} from "../types"

const DEFAULT_STORE_SETTINGS: StoreSettings = storeSettingsSchema.parse({
  general: {},
  shipping: {},
  credit: {},
  pos: {},
  inventory: {},
})

function normalizeValueType(value: unknown): SettingValueType {
  if (
    value === "string" ||
    value === "number" ||
    value === "boolean" ||
    value === "json"
  ) {
    return value
  }
  return "json"
}

function parseJsonValue(value: unknown): unknown {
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

function mapRowsToSettings(
  rows: Array<{ key: string; value: unknown }>
): StoreSettings {
  const map = new Map<string, unknown>()
  for (const row of rows) {
    map.set(row.key, parseJsonValue(row.value))
  }

  const rawTree = {
    general: {
      defaultLocale: map.get(STORE_SETTING_KEYS.DEFAULT_LOCALE),
      siteName: map.get(STORE_SETTING_KEYS.SITE_NAME),
      siteDescription: map.get(STORE_SETTING_KEYS.SITE_DESCRIPTION),
      homeUrl: map.get(STORE_SETTING_KEYS.HOME_URL),
      storeAddress: map.get(STORE_SETTING_KEYS.STORE_ADDRESS),
      storePhone: map.get(STORE_SETTING_KEYS.STORE_PHONE),
    },
    shipping: {
      freeThresholdSyp: map.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_SYP),
      freeThresholdUsd: map.get(STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_USD),
      defaultFeeSyp: map.get(STORE_SETTING_KEYS.DEFAULT_SHIPPING_FEE_SYP),
      minCreditBalanceForDefaultShipping: map.get(
        STORE_SETTING_KEYS.MIN_CREDIT_BALANCE_FOR_DEFAULT_SHIPPING
      ),
    },
    credit: {
      defaultMaxDebtLimit: map.get(STORE_SETTING_KEYS.DEFAULT_MAX_DEBT_LIMIT),
    },
    pos: {
      defaultCurrency: map.get(STORE_SETTING_KEYS.DEFAULT_CURRENCY),
      allowNegativeStock: map.get(STORE_SETTING_KEYS.ALLOW_NEGATIVE_STOCK),
      receiptFooter: map.get(STORE_SETTING_KEYS.RECEIPT_FOOTER),
    },
    inventory: {
      defaultLowStockThreshold: map.get(
        STORE_SETTING_KEYS.DEFAULT_LOW_STOCK_THRESHOLD
      ),
      autoArchiveOnZero: map.get(STORE_SETTING_KEYS.AUTO_ARCHIVE_ON_ZERO),
    },
  }

  const parsed = storeSettingsSchema.safeParse(rawTree)
  if (parsed.success) return parsed.data

  return {
    general: {
      ...DEFAULT_STORE_SETTINGS.general,
      ...(typeof rawTree.general.defaultLocale === "string" &&
      (rawTree.general.defaultLocale === "ar" ||
        rawTree.general.defaultLocale === "en")
        ? { defaultLocale: rawTree.general.defaultLocale }
        : {}),
      ...(typeof rawTree.general.siteName === "string" &&
      rawTree.general.siteName.trim()
        ? { siteName: rawTree.general.siteName.trim() }
        : {}),
      ...(typeof rawTree.general.siteDescription === "string"
        ? { siteDescription: rawTree.general.siteDescription.trim() }
        : {}),
      ...(typeof rawTree.general.homeUrl === "string" &&
      rawTree.general.homeUrl.trim()
        ? { homeUrl: rawTree.general.homeUrl.trim() }
        : {}),
      ...(typeof rawTree.general.storeAddress === "string"
        ? { storeAddress: rawTree.general.storeAddress.trim() }
        : {}),
      ...(typeof rawTree.general.storePhone === "string"
        ? { storePhone: rawTree.general.storePhone.trim() }
        : {}),
    },
    shipping: {
      ...DEFAULT_STORE_SETTINGS.shipping,
      ...(typeof rawTree.shipping.freeThresholdSyp === "number"
        ? { freeThresholdSyp: rawTree.shipping.freeThresholdSyp }
        : {}),
      ...(typeof rawTree.shipping.freeThresholdUsd === "number"
        ? { freeThresholdUsd: rawTree.shipping.freeThresholdUsd }
        : {}),
      ...(typeof rawTree.shipping.defaultFeeSyp === "number"
        ? { defaultFeeSyp: rawTree.shipping.defaultFeeSyp }
        : {}),
      ...(typeof rawTree.shipping.minCreditBalanceForDefaultShipping === "number"
        ? {
            minCreditBalanceForDefaultShipping:
              rawTree.shipping.minCreditBalanceForDefaultShipping,
          }
        : {}),
    },
    credit: {
      ...DEFAULT_STORE_SETTINGS.credit,
      ...(typeof rawTree.credit.defaultMaxDebtLimit === "number"
        ? { defaultMaxDebtLimit: rawTree.credit.defaultMaxDebtLimit }
        : {}),
    },
    pos: {
      ...DEFAULT_STORE_SETTINGS.pos,
      ...(rawTree.pos.defaultCurrency === "SYP" ||
      rawTree.pos.defaultCurrency === "USD"
        ? { defaultCurrency: rawTree.pos.defaultCurrency }
        : {}),
      ...(typeof rawTree.pos.allowNegativeStock === "boolean"
        ? { allowNegativeStock: rawTree.pos.allowNegativeStock }
        : {}),
      ...(typeof rawTree.pos.receiptFooter === "string"
        ? { receiptFooter: rawTree.pos.receiptFooter.trim() }
        : {}),
    },
    inventory: {
      ...DEFAULT_STORE_SETTINGS.inventory,
      ...(typeof rawTree.inventory.defaultLowStockThreshold === "number"
        ? {
            defaultLowStockThreshold: rawTree.inventory.defaultLowStockThreshold,
          }
        : {}),
      ...(typeof rawTree.inventory.autoArchiveOnZero === "boolean"
        ? { autoArchiveOnZero: rawTree.inventory.autoArchiveOnZero }
        : {}),
    },
  }
}

const getCachedPublicSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("store_settings")
      .select("key, value")
      .eq("is_public", true)

    if (error || !data) {
      if (error) console.error("[getCachedPublicSettings] failed", error)
      return DEFAULT_STORE_SETTINGS
    }

    return mapRowsToSettings(data)
  },
  ["store-settings-public"],
  { tags: [CACHE_TAG.SETTINGS] }
)

/** جلب الإعدادات العامة المنسّقة (للمتجر والـ SSR مع كاش). */
export async function getStoreSettings(): Promise<StoreSettings> {
  return getCachedPublicSettings()
}

/** جلب كل صفوف الإعدادات للوحة التحكم بعد التحقق من الصلاحيات. */
export async function getStoreSettingsRows(options?: {
  groupName?: string
  query?: string
}): Promise<SettingsActionResult<StoreSettingItem[]>> {
  try {
    const denied =
      (await requirePermission(PERMISSIONS.VIEW_SETTINGS_DASHBOARD)) ??
      (await requirePermission(PERMISSIONS.READ_SETTINGS))

    if (denied) {
      return {
        success: false,
        error: denied.error === "UNAUTHORIZED" ? "UNAUTHORIZED" : "FORBIDDEN",
      }
    }

    const supabase = await createServerClient()
    let request = supabase
      .from("store_settings")
      .select(
        "key, group_name, value, value_type, is_public, description, updated_at"
      )
      .order("group_name", { ascending: true })
      .order("key", { ascending: true })

    if (options?.groupName && options.groupName !== "all") {
      request = request.eq("group_name", options.groupName)
    }

    const trimmedQuery = options?.query?.trim()
    if (trimmedQuery) {
      request = request.or(
        `key.ilike.%${trimmedQuery}%,description.ilike.%${trimmedQuery}%`
      )
    }

    const { data, error } = await request

    if (error) {
      console.error("[getStoreSettingsRows] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    const items: StoreSettingItem[] = (data ?? []).map((row) => ({
      key: row.key,
      groupName: row.group_name,
      value: row.value,
      valueType: normalizeValueType(row.value_type),
      isPublic: Boolean(row.is_public),
      description: row.description,
      updatedAt: row.updated_at,
    }))

    return { success: true, data: items }
  } catch (error) {
    console.error("[getStoreSettingsRows] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}

/** جلب إعداد واحد بالمفتاح (للمستخدمين المصرح لهم). */
export async function getStoreSettingByKey(
  key: string
): Promise<SettingsActionResult<StoreSettingItem | null>> {
  try {
    const denied = await requirePermission(PERMISSIONS.READ_SETTINGS)
    if (denied) {
      return {
        success: false,
        error: denied.error === "UNAUTHORIZED" ? "UNAUTHORIZED" : "FORBIDDEN",
      }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("store_settings")
      .select(
        "key, group_name, value, value_type, is_public, description, updated_at"
      )
      .eq("key", key)
      .maybeSingle()

    if (error) {
      console.error("[getStoreSettingByKey] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    if (!data) {
      return { success: true, data: null }
    }

    return {
      success: true,
      data: {
        key: data.key,
        groupName: data.group_name,
        value: data.value,
        valueType: normalizeValueType(data.value_type),
        isPublic: Boolean(data.is_public),
        description: data.description,
        updatedAt: data.updated_at,
      },
    }
  } catch (error) {
    console.error("[getStoreSettingByKey] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}