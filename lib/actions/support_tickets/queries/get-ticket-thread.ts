/**
 * @file app/actions/support_tickets/queries/get-ticket-thread.ts
 * @role Query action to fetch a single support ticket and its ordered messages.
 */
"use server"

import { closeSupportTicketSchema } from "../schema"
import { mapRpcError } from "../shared"
import type { SupportActionResult, SupportTicketThread } from "../types"
import { createServerClient } from "@/lib/database/supabase/server"

export async function getSupportTicketThreadAction(
  ticketId: string
): Promise<SupportActionResult<SupportTicketThread>> {
  try {
    const parsedId = closeSupportTicketSchema.safeParse({ ticketId })
    if (!parsedId.success) {
      return { success: false, error: "INVALID_SUPPORT_TICKET_ID" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data: ticket, error: ticketError } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("id", parsedId.data.ticketId)
      .single()

    if (ticketError || !ticket) {
      return {
        success: false,
        error: mapRpcError(ticketError?.message, "SUPPORT_TICKET_NOT_FOUND"),
      }
    }

    const { data: messages, error: messagesError } = await supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", ticket.id)
      .order("created_at", { ascending: true })

    if (messagesError) {
      return {
        success: false,
        error: mapRpcError(messagesError.message, "GET_SUPPORT_TICKET_ERROR"),
      }
    }

    return {
      success: true,
      data: {
        ticket,
        messages: messages ?? [],
      },
    }
  } catch {
    return { success: false, error: "GET_SUPPORT_TICKET_ERROR" }
  }
}