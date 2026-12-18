/**
 * @file lib/actions/users/types.ts
 * @role Type definitions for user management.
 * @inputs value: string
 * @outputs value is UserStatus
 */
import type { Database } from "@/lib/database/supabase/database.types"

export type UserStatus = "active" | "suspended" | "banned"

export type UserProfileRow = Database["public"]["Tables"]["profiles"]["Row"]

type RawAdminUsersListReturns =
  Database["public"]["Functions"]["get_admin_users_list"]["Returns"]

type AdminUserRpcRow = RawAdminUsersListReturns extends readonly (infer T)[]
  ? T
  : RawAdminUsersListReturns extends (infer T)[]
    ? T
    : {
        id: string
        created_at: string
        roles?: string[] | null
      }

export type AdminUserSummary = Omit<
  AdminUserRpcRow,
  | "first_name"
  | "last_name"
  | "email"
  | "phone"
  | "avatar"
  | "status"
  | "ban_reason"
  | "banned_at"
> & {
  id: string
  created_at: string
  roles?: string[] | null
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  avatar: string | null
  gender?: string | null
  status: UserStatus
  ban_reason: string | null
  banned_at: string | null
  email_verified?: boolean | null
  phone_verified?: boolean | null
  updated_at?: string | null
}

export function isUserStatus(value: string): value is UserStatus {
  return value === "active" || value === "suspended" || value === "banned"
}