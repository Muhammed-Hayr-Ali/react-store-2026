/**
 * @file app/actions/support_tickets/queries/list-tickets.ts
 * @role Query action to list the authenticated user's support tickets.
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
 import { mapRpcError } from "../shared"
import type { SupportActionResult, SupportTicketRow } from "../types"

export async function listSupportTicketsAction(): Promise<
  SupportActionResult<SupportTicketRow[]>
> {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("last_message_at", { ascending: false })

    if (error) {
      return {
        success: false,
        error: mapRpcError(error.message, "LIST_SUPPORT_TICKETS_ERROR"),
      }
    }

    return { success: true, data: data ?? [] }
  } catch {
    return { success: false, error: "LIST_SUPPORT_TICKETS_ERROR" }
  }
}