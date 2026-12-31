"use server"

import { getSettingsResult } from "./getSettings"

export interface StoreInfo {
  name: string
  address: string
  phone: string
  footer: string
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

/** معلومات المتجر العامة التي تظهر على الفاتورة فقط. يعيد null عند الفشل. */
export async function getStoreInfo(): Promise<StoreInfo | null> {
  const result = await getSettingsResult()
  if (!result.success) return null

  const { data } = result
  return {
    name: text(data.siteName),
    address: text(data.storeAddress),
    phone: text(data.storePhone),
    footer: text(data.receiptFooter),
  }
}
