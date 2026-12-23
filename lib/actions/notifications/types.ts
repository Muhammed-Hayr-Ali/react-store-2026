import type { Database, Json } from "@/lib/database/supabase/database.types"

export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"]
export type NotificationInsert =
  Database["public"]["Tables"]["notifications"]["Insert"]
export type NotificationUpdate =
  Database["public"]["Tables"]["notifications"]["Update"]

export type NotificationType =
  | "new_order"
  | "order_cancelled"
  | "low_stock"
  | "order_status"
  | "support_ticket"
  | "new_review"
  | "newsletter"
  | "new_user"
  | "system"

export type NotificationJson = Json

export interface NotificationsFeed {
  items: NotificationRow[]
  unreadCount: number
}
