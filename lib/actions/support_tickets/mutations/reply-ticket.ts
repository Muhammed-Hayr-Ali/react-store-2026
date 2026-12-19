/**
 * @file app/actions/support_tickets/mutations/reply-ticket.ts
 * @role Mutation action to append a reply to an open support ticket.
 */
"use server"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  replySupportTicketSchema,
  type ReplySupportTicketInput,
} from "../schema"
import { mapRpcError, revalidateSupportPaths } from "../shared"
import type { SupportActionResult, SupportMessageRow } from "../types"
import { createServerClient } from "@/lib/database/supabase/server"

export async function replySupportTicketAction(
  input: ReplySupportTicketInput
): Promise<SupportActionResult<SupportMessageRow>> {
  try {
    const parsed = replySupportTicketSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false,
        error: getActionErrorKey(parsed.error.issues[0]?.message),
      }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data, error } = await supabase.rpc("reply_support_ticket", {
      p_ticket_id: parsed.data.ticketId,
      p_body: parsed.data.body,
    })

    if (error || !data) {
      return {
        success: false,
        error: mapRpcError(error?.message, "REPLY_SUPPORT_TICKET_ERROR"),
      }
    }

    revalidateSupportPaths(parsed.data.ticketId)
    return { success: true, data }
  } catch {
    return { success: false, error: "REPLY_SUPPORT_TICKET_ERROR" }
  }
}