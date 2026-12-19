/**
 * @file app/actions/support_tickets/mutations/create-ticket.ts
 * @role Mutation action to create a support ticket with its initial message.
 */
"use server"

 import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  createSupportTicketSchema,
  type CreateSupportTicketInput,
} from "../schema"
import { mapRpcError, revalidateSupportPaths } from "../shared"
import type { SupportActionResult, SupportTicketRow } from "../types"
import { createServerClient } from "@/lib/database/supabase/server"

export async function createSupportTicketAction(
  input: CreateSupportTicketInput
): Promise<SupportActionResult<SupportTicketRow>> {
  try {
    const parsed = createSupportTicketSchema.safeParse(input)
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

    const { data, error } = await supabase.rpc("create_support_ticket", {
      p_subject: parsed.data.subject,
      p_body: parsed.data.body,
      p_order_id: parsed.data.orderId ?? undefined,
    })

    if (error || !data) {
      return {
        success: false,
        error: mapRpcError(error?.message, "CREATE_SUPPORT_TICKET_ERROR"),
      }
    }

    revalidateSupportPaths(data.id)
    return { success: true, data }
  } catch {
    return { success: false, error: "CREATE_SUPPORT_TICKET_ERROR" }
  }
}