/**
 * @file app/actions/support_tickets/schema.ts
 * @role Zod validation schemas for support ticket creation, replies, and closing.
 */
import { z } from "zod"

export const supportTicketStatusSchema = z.enum([
  "open",
  "answered",
  "closed",
])

export const createSupportTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "INVALID_SUPPORT_SUBJECT")
    .max(160, "INVALID_SUPPORT_SUBJECT"),
  body: z
    .string()
    .trim()
    .min(2, "INVALID_SUPPORT_MESSAGE_BODY")
    .max(2000, "INVALID_SUPPORT_MESSAGE_BODY"),
  orderId: z.string().uuid("INVALID_SUPPORT_ORDER_ID").nullable().optional(),
})

export const replySupportTicketSchema = z.object({
  ticketId: z.string().uuid("INVALID_SUPPORT_TICKET_ID"),
  body: z
    .string()
    .trim()
    .min(2, "INVALID_SUPPORT_MESSAGE_BODY")
    .max(2000, "INVALID_SUPPORT_MESSAGE_BODY"),
})

export const closeSupportTicketSchema = z.object({
  ticketId: z.string().uuid("INVALID_SUPPORT_TICKET_ID"),
})

export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>
export type ReplySupportTicketInput = z.infer<typeof replySupportTicketSchema>
export type CloseSupportTicketInput = z.infer<typeof closeSupportTicketSchema>