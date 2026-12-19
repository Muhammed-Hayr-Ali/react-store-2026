/**
 * @file app/actions/support_tickets/types.ts
 * @role Type definitions for Marketna support tickets derived from Supabase generated types.
 */

import type { Database } from "@/lib/database/supabase/database.types"
import type { ActionErrorKey } from "@/lib/actions/error-keys"

export type SupportTicketRow =
  Database["public"]["Tables"]["support_tickets"]["Row"]

export type SupportMessageRow =
  Database["public"]["Tables"]["support_messages"]["Row"]

export type SupportTicketStatus = SupportTicketRow["status"]

export type CreateSupportTicketRpcArgs =
  Database["public"]["Functions"]["create_support_ticket"]["Args"]

export type ReplySupportTicketRpcArgs =
  Database["public"]["Functions"]["reply_support_ticket"]["Args"]

export type CloseSupportTicketRpcArgs =
  Database["public"]["Functions"]["close_support_ticket"]["Args"]

export interface SupportTicketSummary extends SupportTicketRow {
  order_number?: string | null
}

export interface SupportTicketThread {
  ticket: SupportTicketSummary
  messages: SupportMessageRow[]
}

export type SupportActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: ActionErrorKey }