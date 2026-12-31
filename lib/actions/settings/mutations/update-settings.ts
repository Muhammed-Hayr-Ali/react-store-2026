"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { z } from "zod"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Json } from "@/lib/database/supabase/database.types"
import { createServerClient } from "@/lib/database/supabase/server"

import {
  STORE_SETTING_KEYS,
  creditSettingsSchema,
  generalSettingsSchema,
  inventorySettingsSchema,
  posSettingsSchema,
  shippingSettingsSchema,
  storeSettingsBulkUpsertSchema,
  storeSettingsSchema,
  storeSettingUpsertSchema,
} from "../schemas"
import type {
  SettingsActionResult,
  StoreSettingInsert,
  StoreSettings,
} from "../types"

type NonNullableJson = NonNullable<Json>

function mapGuardError(error: string): "UNAUTHORIZED" | "FORBIDDEN" {
  return error === "UNAUTHORIZED" ? "UNAUTHORIZED" : "FORBIDDEN"
}

function revalidateSettingsCache() {
  revalidateTag(CACHE_TAG.SETTINGS, { expire: 0 })
  revalidatePath("/", "layout")
  revalidatePath("/dashboard/settings")
}

function toNonNullableJson(value: unknown): NonNullableJson {
  if (value === null || value === undefined) {
    return {} as NonNullableJson
  }
  return value as NonNullableJson
}

function extractFieldErrors(
  error: z.ZodError
): Record<string, string[] | undefined> {
  const flattened = error.flatten().fieldErrors
  const details: Record<string, string[] | undefined> = {}

  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages)) {
      details[key] = messages.filter((msg): msg is string => Boolean(msg))
    }
  }

  return details
}

/** حفظ أو تحديث إعداد واحد (Upsert) بالاعتماد على المفتاح. */
export async function upsertStoreSetting(
  input: unknown
): Promise<SettingsActionResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_SETTINGS)
    if (denied) {
      return { success: false, error: mapGuardError(denied.error) }
    }

    const parsed = storeSettingUpsertSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        details: extractFieldErrors(parsed.error),
      }
    }

    const supabase = await createServerClient()
    const { data: auth } = await supabase.auth.getUser()

    const row: StoreSettingInsert = {
      key: parsed.data.key,
      group_name: parsed.data.group_name,
      value: toNonNullableJson(parsed.data.value),
      value_type: parsed.data.value_type,
      is_public: parsed.data.is_public,
      description: parsed.data.description ?? null,
      updated_by: auth.user?.id ?? null,
    }

    const { error } = await supabase
      .from("store_settings")
      .upsert(row, { onConflict: "key" })

    if (error) {
      console.error("[upsertStoreSetting] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    revalidateSettingsCache()
    return { success: true }
  } catch (error) {
    console.error("[upsertStoreSetting] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}

/** حفظ أو تحديث مجموعة صفوف من الإعدادات دفعة واحدة. */
export async function upsertStoreSettingsBulk(
  input: unknown
): Promise<SettingsActionResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_SETTINGS)
    if (denied) {
      return { success: false, error: mapGuardError(denied.error) }
    }

    const parsed = storeSettingsBulkUpsertSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        details: extractFieldErrors(parsed.error),
      }
    }

    const supabase = await createServerClient()
    const { data: auth } = await supabase.auth.getUser()
    const updatedBy = auth.user?.id ?? null

    const rows: StoreSettingInsert[] = parsed.data.map((item) => ({
      key: item.key,
      group_name: item.group_name,
      value: toNonNullableJson(item.value),
      value_type: item.value_type,
      is_public: item.is_public,
      description: item.description ?? null,
      updated_by: updatedBy,
    }))

    const { error } = await supabase
      .from("store_settings")
      .upsert(rows, { onConflict: "key" })

    if (error) {
      console.error("[upsertStoreSettingsBulk] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    revalidateSettingsCache()
    return { success: true }
  } catch (error) {
    console.error("[upsertStoreSettingsBulk] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}

/** تحديث إعدادات قسم محدد (general / shipping / credit / pos / inventory). */
export async function updateStoreSettingsSection<
  TSection extends keyof StoreSettings,
>(
  section: TSection,
  values: unknown
): Promise<SettingsActionResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_SETTINGS)
    if (denied) {
      return { success: false, error: mapGuardError(denied.error) }
    }

    const supabase = await createServerClient()
    const { data: auth } = await supabase.auth.getUser()
    const updatedBy = auth.user?.id ?? null
    let rows: StoreSettingInsert[] = []

    if (section === "general") {
      const parsed = generalSettingsSchema.safeParse(values)
      if (!parsed.success) {
        return {
          success: false,
          error: "VALIDATION_ERROR",
          details: extractFieldErrors(parsed.error),
        }
      }
      const d = parsed.data
      rows = [
        { key: STORE_SETTING_KEYS.DEFAULT_LOCALE, group_name: "general", value: toNonNullableJson(d.defaultLocale), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.SITE_NAME, group_name: "general", value: toNonNullableJson(d.siteName), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.SITE_DESCRIPTION, group_name: "general", value: toNonNullableJson(d.siteDescription), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.HOME_URL, group_name: "general", value: toNonNullableJson(d.homeUrl), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.STORE_ADDRESS, group_name: "general", value: toNonNullableJson(d.storeAddress), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.STORE_PHONE, group_name: "general", value: toNonNullableJson(d.storePhone), value_type: "string", is_public: true, updated_by: updatedBy },
      ]
    } else if (section === "shipping") {
      const parsed = shippingSettingsSchema.safeParse(values)
      if (!parsed.success) {
        return {
          success: false,
          error: "VALIDATION_ERROR",
          details: extractFieldErrors(parsed.error),
        }
      }
      const d = parsed.data
      rows = [
        { key: STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_SYP, group_name: "shipping", value: toNonNullableJson(d.freeThresholdSyp), value_type: "number", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.FREE_SHIPPING_THRESHOLD_USD, group_name: "shipping", value: toNonNullableJson(d.freeThresholdUsd), value_type: "number", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.DEFAULT_SHIPPING_FEE_SYP, group_name: "shipping", value: toNonNullableJson(d.defaultFeeSyp), value_type: "number", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.MIN_CREDIT_BALANCE_FOR_DEFAULT_SHIPPING, group_name: "shipping", value: toNonNullableJson(d.minCreditBalanceForDefaultShipping), value_type: "number", is_public: false, updated_by: updatedBy },
      ]
    } else if (section === "credit") {
      const parsed = creditSettingsSchema.safeParse(values)
      if (!parsed.success) {
        return {
          success: false,
          error: "VALIDATION_ERROR",
          details: extractFieldErrors(parsed.error),
        }
      }
      rows = [
        { key: STORE_SETTING_KEYS.DEFAULT_MAX_DEBT_LIMIT, group_name: "credit", value: toNonNullableJson(parsed.data.defaultMaxDebtLimit), value_type: "number", is_public: false, updated_by: updatedBy },
      ]
    } else if (section === "pos") {
      const parsed = posSettingsSchema.safeParse(values)
      if (!parsed.success) {
        return {
          success: false,
          error: "VALIDATION_ERROR",
          details: extractFieldErrors(parsed.error),
        }
      }
      const d = parsed.data
      rows = [
        { key: STORE_SETTING_KEYS.DEFAULT_CURRENCY, group_name: "pos", value: toNonNullableJson(d.defaultCurrency), value_type: "string", is_public: true, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.ALLOW_NEGATIVE_STOCK, group_name: "pos", value: toNonNullableJson(d.allowNegativeStock), value_type: "boolean", is_public: false, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.RECEIPT_FOOTER, group_name: "pos", value: toNonNullableJson(d.receiptFooter), value_type: "string", is_public: true, updated_by: updatedBy },
      ]
    } else if (section === "inventory") {
      const parsed = inventorySettingsSchema.safeParse(values)
      if (!parsed.success) {
        return {
          success: false,
          error: "VALIDATION_ERROR",
          details: extractFieldErrors(parsed.error),
        }
      }
      const d = parsed.data
      rows = [
        { key: STORE_SETTING_KEYS.DEFAULT_LOW_STOCK_THRESHOLD, group_name: "inventory", value: toNonNullableJson(d.defaultLowStockThreshold), value_type: "number", is_public: false, updated_by: updatedBy },
        { key: STORE_SETTING_KEYS.AUTO_ARCHIVE_ON_ZERO, group_name: "inventory", value: toNonNullableJson(d.autoArchiveOnZero), value_type: "boolean", is_public: false, updated_by: updatedBy },
      ]
    } else {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const { error } = await supabase
      .from("store_settings")
      .upsert(rows, { onConflict: "key" })

    if (error) {
      console.error("[updateStoreSettingsSection] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    revalidateSettingsCache()
    return { success: true }
  } catch (error) {
    console.error("[updateStoreSettingsSection] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}

/** حذف إعداد مخصص بالمفتاح. */
export async function deleteStoreSetting(
  key: string
): Promise<SettingsActionResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_SETTINGS)
    if (denied) {
      return { success: false, error: mapGuardError(denied.error) }
    }

    const trimmedKey = key.trim()
    if (!trimmedKey) {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("store_settings")
      .delete()
      .eq("key", trimmedKey)
      .select("key")
      .maybeSingle()

    if (error) {
      console.error("[deleteStoreSetting] failed", error)
      return { success: false, error: "DATABASE_ERROR" }
    }

    if (!data) {
      return { success: false, error: "NOT_FOUND" }
    }

    revalidateSettingsCache()
    return { success: true }
  } catch (error) {
    console.error("[deleteStoreSetting] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}

/** استيراد مجموعة كاملة من الإعدادات (يتطلب IMPORT_SETTINGS). */
export async function importStoreSettings(
  input: unknown
): Promise<SettingsActionResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.IMPORT_SETTINGS)
    if (denied) {
      return { success: false, error: mapGuardError(denied.error) }
    }

    if (Array.isArray(input)) {
      return upsertStoreSettingsBulk(input)
    }

    const parsed = storeSettingsSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        details: extractFieldErrors(parsed.error),
      }
    }

    const sections: Array<keyof StoreSettings> = [
      "general",
      "shipping",
      "credit",
      "pos",
      "inventory",
    ]

    for (const section of sections) {
      const result = await updateStoreSettingsSection(
        section,
        parsed.data[section]
      )
      if (!result.success) return result
    }

    return { success: true }
  } catch (error) {
    console.error("[importStoreSettings] unexpected error", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}