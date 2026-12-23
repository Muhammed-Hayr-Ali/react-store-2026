/**
 * @file app/actions/support_tickets/mutations/reply-ticket.ts
 * @role Mutation action to append a reply to an open support ticket
 *       and notify admins when the reply is from a customer.
 */
"use server"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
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

    // إشعار الإدارة فقط إذا كان الرد من العميل (وليس من موظف دعم)
    if (!data.is_staff) {
      try {
        const { data: ticketRow } = await supabase
          .from("support_tickets")
          .select("ticket_number, subject")
          .eq("id", parsed.data.ticketId)
          .maybeSingle()

        const preview =
          parsed.data.body.length > 80
            ? `${parsed.data.body.slice(0, 80)}...`
            : parsed.data.body

        const notifyResult = await notifyAdmins({
          type: "support_ticket",
          titleKey: "SUPPORT_TICKET_REPLY_TITLE",
          bodyKey: "SUPPORT_TICKET_REPLY_BODY",
          metadata: {
            ticket_id: parsed.data.ticketId,
            ticket_number: ticketRow?.ticket_number ?? "",
            subject: ticketRow?.subject ?? "",
            message_preview: preview,
          },
          link: `/dashboard/support/${parsed.data.ticketId}`,
        })

        if (!notifyResult.success) {
          console.error(
            "[replySupportTicketAction] Admin notification failed",
            {
              ticketId: parsed.data.ticketId,
              error: notifyResult.error,
              fieldErrors: notifyResult.fieldErrors,
            }
          )
        }
      } catch (notifyError) {
        console.error(
          "[replySupportTicketAction] Admin notification threw unexpectedly",
          { ticketId: parsed.data.ticketId, notifyError }
        )
      }
    }

    revalidateSupportPaths(parsed.data.ticketId)
    return { success: true, data }
  } catch {
    return { success: false, error: "REPLY_SUPPORT_TICKET_ERROR" }
  }
}