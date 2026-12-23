/**
 * @file app/actions/support_tickets/mutations/create-ticket.ts
 * @role Mutation action to create a support ticket with its initial message
 *       and notify admins without blocking ticket creation.
 */
"use server"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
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

    // إرسال تنبيه للإدارة دون تعطيل إنشاء التذكرة عند فشل الإشعار
    try {
      const notifyResult = await notifyAdmins({
        type: "support_ticket",
        titleKey: "NEW_SUPPORT_TICKET_TITLE",
        bodyKey: "NEW_SUPPORT_TICKET_BODY",
        metadata: {
          ticket_id: data.id,
          ticket_number: data.ticket_number,
          subject: data.subject,
        },
        link: `/dashboard/support/${data.id}`,
      })

      if (!notifyResult.success) {
        console.error("[createSupportTicketAction] Admin notification failed", {
          ticketId: data.id,
          error: notifyResult.error,
          fieldErrors: notifyResult.fieldErrors,
        })
      }
    } catch (notifyError) {
      console.error(
        "[createSupportTicketAction] Admin notification threw unexpectedly",
        { ticketId: data.id, notifyError }
      )
    }

    revalidateSupportPaths(data.id)
    return { success: true, data }
  } catch {
    return { success: false, error: "CREATE_SUPPORT_TICKET_ERROR" }
  }
}