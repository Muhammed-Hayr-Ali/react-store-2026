"use server"

import { revalidatePath } from "next/cache"
import { createServerClient } from "@/lib/database/supabase/server"
import { syncExchangeRate } from "./sync-exchange-rate"
import type {
  SyncExchangeRateInput,
  SyncExchangeRateResult,
} from "./types"

export async function refreshExchangeRate(
  input: SyncExchangeRateInput = {}
): Promise<SyncExchangeRateResult> {
  try {
    const supabase = await createServerClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return {
        ok: false,
        status: 401,
        error: "Unauthorized",
      }
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin")
    if (adminError || !isAdmin) {
      return {
        ok: false,
        status: 403,
        error: "Forbidden: admin access required",
      }
    }

    const result = await syncExchangeRate(input)
    if (!result.ok) {
      return result
    }

    revalidatePath("/", "layout")
    revalidatePath("/dashboard", "layout")

    return result
  } catch (error) {
    return {
      ok: false,
      status: 500,
      error: error instanceof Error ? error.message : "Failed to refresh exchange rate",
    }
  }
}