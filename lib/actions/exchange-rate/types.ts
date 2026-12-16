import type { z } from "zod"
import type { syncExchangeRateInputSchema } from "./schema"

export type SyncExchangeRateInput = z.input<typeof syncExchangeRateInputSchema>
export type ParsedSyncExchangeRateInput = z.output<
  typeof syncExchangeRateInputSchema
>

export interface SyncedExchangeRateData {
  id: string
  city: string
  currency_code: string
  unit: string
  buy_rate: number
  sell_rate: number
  store_rate: number
  source_updated_at: string | null
}

export type SyncExchangeRateResult =
  | ({
      ok: true
    } & SyncedExchangeRateData)
  | {
      ok: false
      status: number
      error: string
      missing?: string[]
    }