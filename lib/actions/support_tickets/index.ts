/**
 * @file app/actions/support_tickets/index.ts
 * @role Unified barrel export for all support ticket actions, types, and schemas.
 */

// Queries
export { listSupportTicketsAction } from "./queries/list-tickets"
export { getSupportTicketThreadAction } from "./queries/get-ticket-thread"

// Mutations
export { createSupportTicketAction } from "./mutations/create-ticket"
export { replySupportTicketAction } from "./mutations/reply-ticket"
export { closeSupportTicketAction } from "./mutations/close-ticket"

// Schemas & Input Types
export {
  supportTicketStatusSchema,
  createSupportTicketSchema,
  replySupportTicketSchema,
  closeSupportTicketSchema,
  type CreateSupportTicketInput,
  type ReplySupportTicketInput,
  type CloseSupportTicketInput,
} from "./schema"

// Database & Domain Types
export type {
  SupportTicketRow,
  SupportMessageRow,
  SupportTicketStatus,
  CreateSupportTicketRpcArgs,
  ReplySupportTicketRpcArgs,
  CloseSupportTicketRpcArgs,
  SupportTicketSummary,
  SupportTicketThread,
  SupportActionResult,
} from "./types"