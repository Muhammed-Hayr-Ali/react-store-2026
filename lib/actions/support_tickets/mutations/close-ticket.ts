/**
 * @file app/actions/support_tickets/mutations/close-ticket.ts
 * @role Mutation action to close a support ticket.
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import {
  closeSupportTicketSchema,
  type CloseSupportTicketInput,
} from "../schema"
import { mapRpcError, revalidateSupportPaths } from "../shared"
import type { SupportActionResult, SupportTicketRow } from "../types"

export async function closeSupportTicketAction(
  input: CloseSupportTicketInput
): Promise<SupportActionResult<SupportTicketRow>> {
  try {
    const parsed = closeSupportTicketSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: "INVALID_SUPPORT_TICKET_ID" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data, error } = await supabase.rpc("close_support_ticket", {
      p_ticket_id: parsed.data.ticketId,
    })

    if (error || !data) {
      return {
        success: false,
        error: mapRpcError(error?.message, "CLOSE_SUPPORT_TICKET_ERROR"),
      }
    }

    revalidateSupportPaths(parsed.data.ticketId)
    return { success: true, data }
  } catch {
    return { success: false, error: "CLOSE_SUPPORT_TICKET_ERROR" }
  }
}
