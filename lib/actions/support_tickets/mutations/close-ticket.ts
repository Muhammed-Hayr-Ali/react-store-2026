/**
 * @file app/actions/support_tickets/mutations/close-ticket.ts
 * @role Mutation action to close a support ticket and notify admins
 *       without blocking ticket closure.
 */
"use server"

import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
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

    // إشعار الإدارة عند إغلاق التذكرة دون تعطيل العملية عند فشل الإشعار
    try {
      const notifyResult = await notifyAdmins({
        type: "support_ticket",
        titleKey: "SUPPORT_TICKET_CLOSED_TITLE",
        bodyKey: "SUPPORT_TICKET_CLOSED_BODY",
        metadata: {
          ticket_id: data.id,
          ticket_number: data.ticket_number,
          subject: data.subject,
        },
        link: `/dashboard/support/${data.id}`,
      })

      if (!notifyResult.success) {
        console.error("[closeSupportTicketAction] Admin notification failed", {
          ticketId: data.id,
          error: notifyResult.error,
          fieldErrors: notifyResult.fieldErrors,
        })
      }
    } catch (notifyError) {
      console.error(
        "[closeSupportTicketAction] Admin notification threw unexpectedly",
        { ticketId: data.id, notifyError }
      )
    }

    revalidateSupportPaths(parsed.data.ticketId)
    return { success: true, data }
  } catch {
    return { success: false, error: "CLOSE_SUPPORT_TICKET_ERROR" }
  }
}