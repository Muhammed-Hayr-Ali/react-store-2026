"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS, type AppPermission } from "@/lib/actions/role"
import type {
  SupportMessageRow,
  SupportTicketRow,
} from "@/lib/actions/support_tickets"
import { revalidateSupportPaths } from "../shared"
import { ApiResult } from "../../types/utils"

export interface AdminSupportTicketRow extends SupportTicketRow {
  customer_name: string | null
  customer_email: string | null
  customer_avatar: string | null
  order_number: string | null
}

type AdminTableName =
  | "support_tickets"
  | "support_messages"
  | "profiles"
  | "orders"

type AdminDbClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (relation: AdminTableName) => any
}

async function assertAdminPermission(required: AppPermission): Promise<boolean> {
  const [direct, full] = await Promise.all([
    hasPermission(required),
    hasPermission(PERMISSIONS.MANAGE_SUPPORT_TICKETS),
  ])
  return direct || full
}

async function getAdminSupabase(): Promise<AdminDbClient> {
  const mod = await import("@/lib/database/supabase/admin")
  return mod.createAdminClient() as unknown as AdminDbClient
}

export async function listAdminSupportTicketsAction(): Promise<
  ApiResult<AdminSupportTicketRow[]>
> {
  const allowed = await assertAdminPermission(PERMISSIONS.READ_SUPPORT_TICKETS)
  if (!allowed) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  const admin = await getAdminSupabase()
  const { data, error } = await admin
    .from("support_tickets")
    .select("*")
    .order("last_message_at", { ascending: false })

  if (error) {
    return { success: false, error: "LIST_SUPPORT_TICKETS_ERROR" }
  }

  const tickets = (data ?? []) as SupportTicketRow[]
  if (tickets.length === 0) {
    return { success: true, data: [] }
  }

  const userIds = Array.from(new Set(tickets.map((t) => t.user_id)))
  const orderIds = Array.from(
    new Set(tickets.map((t) => t.order_id).filter((id): id is string => Boolean(id)))
  )

  const [profilesRes, ordersRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, first_name, last_name, email, avatar")
      .in("id", userIds),
    orderIds.length > 0
      ? admin.from("orders").select("id, order_number").in("id", orderIds)
      : Promise.resolve({ data: [], error: null }),
  ])

  const profileMap = new Map<
    string,
    { name: string | null; email: string | null; avatar: string | null }
  >()
  for (const p of (profilesRes.data ?? []) as {
    id: string
    first_name: string | null
    last_name: string | null
    email: string | null
    avatar: string | null
  }[]) {
    const fullName = [p.first_name, p.last_name].filter(Boolean).join(" ").trim()
    profileMap.set(p.id, {
      name: fullName || null,
      email: p.email ?? null,
      avatar: p.avatar ?? null,
    })
  }

  const orderMap = new Map<string, string>()
  for (const o of (ordersRes.data ?? []) as {
    id: string
    order_number: string
  }[]) {
    orderMap.set(o.id, o.order_number)
  }

  const rows: AdminSupportTicketRow[] = tickets.map((ticket) => {
    const profile = profileMap.get(ticket.user_id)
    return {
      ...ticket,
      customer_name: profile?.name ?? null,
      customer_email: profile?.email ?? null,
      customer_avatar: profile?.avatar ?? null,
      order_number: ticket.order_id ? (orderMap.get(ticket.order_id) ?? null) : null,
    }
  })

  return { success: true, data: rows }
}

export async function getAdminSupportTicketThreadAction(
  ticketId: string
): Promise<
  ApiResult<{ ticket: SupportTicketRow; messages: SupportMessageRow[] }>
> {
  const allowed = await assertAdminPermission(PERMISSIONS.READ_SUPPORT_TICKETS)
  if (!allowed) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  const admin = await getAdminSupabase()
  const [ticketRes, messagesRes] = await Promise.all([
    admin.from("support_tickets").select("*").eq("id", ticketId).single(),
    admin
      .from("support_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true }),
  ])

  if (ticketRes.error || !ticketRes.data) {
    return { success: false, error: "SUPPORT_TICKET_NOT_FOUND" }
  }
  if (messagesRes.error) {
    return { success: false, error: "GET_SUPPORT_TICKET_ERROR" }
  }

  return {
    success: true,
    data: {
      ticket: ticketRes.data as SupportTicketRow,
      messages: (messagesRes.data ?? []) as SupportMessageRow[],
    },
  }
}

export async function replyAdminSupportTicketAction(input: {
  ticketId: string
  body: string
}): Promise<ApiResult<SupportMessageRow>> {
  const allowed = await assertAdminPermission(PERMISSIONS.REPLY_SUPPORT_TICKETS)
  if (!allowed) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  const body = input.body.trim()
  if (body.length < 2 || body.length > 2000) {
    return { success: false, error: "INVALID_SUPPORT_MESSAGE_BODY" }
  }

  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const senderId = userData.user?.id
  if (!senderId) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const admin = await getAdminSupabase()
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, status")
    .eq("id", input.ticketId)
    .single()

  if (ticketErr || !ticket) {
    return { success: false, error: "SUPPORT_TICKET_NOT_FOUND" }
  }
  if (ticket.status === "closed") {
    return { success: false, error: "SUPPORT_TICKET_CLOSED" }
  }

  const { data: message, error: insertErr } = await admin
    .from("support_messages")
    .insert({
      ticket_id: input.ticketId,
      sender_id: senderId,
      is_staff: true,
      body,
    })
    .select("*")
    .single()

  if (insertErr || !message) {
    return { success: false, error: "REPLY_SUPPORT_TICKET_ERROR" }
  }

  revalidateSupportPaths(input.ticketId)
  return { success: true, data: message as SupportMessageRow }
}

export async function setAdminSupportTicketStatusAction(input: {
  ticketId: string
  status: "open" | "closed"
}): Promise<ApiResult<{ id: string; status: "open" | "closed" }>> {
  const allowed = await assertAdminPermission(PERMISSIONS.CLOSE_SUPPORT_TICKETS)
  if (!allowed) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  const admin = await getAdminSupabase()
  const { data, error } = await admin
    .from("support_tickets")
    .update({ status: input.status })
    .eq("id", input.ticketId)
    .select("id, status")
    .single()

  if (error || !data) {
    return { success: false, error: "CLOSE_SUPPORT_TICKET_ERROR" }
  }

  revalidateSupportPaths(input.ticketId)
  return { success: true, data: { id: data.id, status: input.status } }
}