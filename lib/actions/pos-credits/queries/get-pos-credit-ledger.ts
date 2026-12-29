"use server"

import { createClient } from "@/lib/database/supabase/server"
import type { ActionResult } from "../types"

export async function getPosCustomerBalance(
  profileId: string
): Promise<ActionResult<number>> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("pos_get_customer_balance", {
      p_profile_id: profileId,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, data: Number(data ?? 0) }
  } catch {
    return { success: false, error: "GET_CUSTOMER_BALANCE_ERROR" }
  }
}