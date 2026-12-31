import type { Database, Json } from "@/lib/database/supabase/database.types"

type PublicTables = Database["public"]["Tables"]

/**
 * استخراج نوع جدول store_settings من الأنواع المولدة تلقائياً،
 * مع fallback متوافق في حال لم تُحدَّث database.types.ts بعد.
 */
type StoreSettingsTable = PublicTables extends { store_settings: infer T }
  ? T
  : {
      Row: {
        key: string
        group_name: string
        value: Json
        value_type: "string" | "number" | "boolean" | "json"
        is_public: boolean
        description: string | null
        updated_at: string
        updated_by: string | null
      }
      Insert: {
        key: string
        group_name?: string
        value: Json
        value_type?: "string" | "number" | "boolean" | "json"
        is_public?: boolean
        description?: string | null
        updated_at?: string
        updated_by?: string | null
      }
      Update: {
        key?: string
        group_name?: string
        value?: Json
        value_type?: "string" | "number" | "boolean" | "json"
        is_public?: boolean
        description?: string | null
        updated_at?: string
        updated_by?: string | null
      }
    }

export type StoreSettingRow = StoreSettingsTable["Row"]
export type StoreSettingInsert = StoreSettingsTable["Insert"]
export type StoreSettingUpdate = StoreSettingsTable["Update"]

export type SettingValueType = "string" | "number" | "boolean" | "json"

export type StoreSettingGroup =
  | "general"
  | "shipping"
  | "credit"
  | "pos"
  | "inventory"
  | (string & {})

export type StoreLocale = "ar" | "en"
export type StoreCurrency = "SYP" | "USD"

export interface GeneralSettings {
  defaultLocale: StoreLocale
  siteName: string
  siteDescription: string
  homeUrl: string
  storeAddress: string
  storePhone: string
}

export interface ShippingSettings {
  freeThresholdSyp: number
  freeThresholdUsd: number
  defaultFeeSyp: number
  minCreditBalanceForDefaultShipping: number
}

export interface CreditSettings {
  defaultMaxDebtLimit: number
}

export interface PosSettings {
  defaultCurrency: StoreCurrency
  allowNegativeStock: boolean
  receiptFooter: string
}

export interface InventorySettings {
  defaultLowStockThreshold: number
  autoArchiveOnZero: boolean
}

export interface StoreSettings {
  general: GeneralSettings
  shipping: ShippingSettings
  credit: CreditSettings
  pos: PosSettings
  inventory: InventorySettings
}

export interface StoreSettingItem {
  key: string
  groupName: StoreSettingGroup
  value: Json
  valueType: SettingValueType
  isPublic: boolean
  description: string | null
  updatedAt: string
}

export interface StoreSettingUpsertInput {
  key: string
  group_name: StoreSettingGroup
  value: Json
  value_type: SettingValueType
  is_public: boolean
  description?: string | null
}

export type SettingsActionError =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "DATABASE_ERROR"
  | "NOT_FOUND"
  | "UNEXPECTED_ERROR"

export type SettingsActionResult<T = void> =
  | (T extends void ? { success: true } : { success: true; data: T })
  | {
      success: false
      error: SettingsActionError
      details?: Record<string, string[] | undefined>
    }