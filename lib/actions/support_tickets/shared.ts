/**
 * @file app/actions/support_tickets/shared.ts
 * @role Shared helpers for support ticket queries and mutations.
 */
import { revalidatePath } from "next/cache"

import type { ActionErrorKey } from "@/lib/actions/error-keys"

export function mapRpcError(
  message: string | undefined,
  fallback: ActionErrorKey
): ActionErrorKey {
  if (!message) return fallback
  if (message.includes("AUTH_REQUIRED")) return "AUTH_REQUIRED"
  if (message.includes("PERMISSION_DENIED")) return "PERMISSION_DENIED"
  if (message.includes("TICKET_NOT_FOUND")) return "SUPPORT_TICKET_NOT_FOUND"
  if (message.includes("TICKET_CLOSED")) return "SUPPORT_TICKET_CLOSED"
  if (message.includes("ORDER_NOT_FOUND")) return "ORDER_NOT_FOUND"
  if (message.includes("INVALID_SUBJECT")) return "INVALID_SUPPORT_SUBJECT"
  if (message.includes("INVALID_MESSAGE_BODY"))
    return "INVALID_SUPPORT_MESSAGE_BODY"
  return fallback
}

export function revalidateSupportPaths(ticketId?: string) {
  revalidatePath("/[locale]/account/support", "page")
  revalidatePath("/[locale]/admin/support", "page")

  if (ticketId) {
    revalidatePath(`/[locale]/account/support/${ticketId}`, "page")
    revalidatePath(`/[locale]/admin/support/${ticketId}`, "page")
  }
}